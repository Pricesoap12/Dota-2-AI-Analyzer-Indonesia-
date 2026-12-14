"""Dota 2 Replay Parser Bridge for AegisAI using gem-dota.

Reads a .dem (or compressed .dem.bz2 / .dem.zst) replay file, parses match
telemetry and post-parse analysis via gem, and prints a structured JSON payload
compatible with shared/types.ts.
"""

from __future__ import annotations

import bz2
import hashlib
import json
import os
import sys
import tempfile
import time
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

import gem
import gem.constants as constants
from gem.extractors.draft import resolve_pick_team


def emit_progress(pct: int, stage: str) -> None:
    """Emit a single-line JSON progress update for the Electron host."""
    print(json.dumps({"type": "progress", "pct": pct, "stage": stage}), flush=True)


def team_label(team_num: int | None) -> str:
    if team_num == 2:
        return "radiant"
    if team_num == 3:
        return "dire"
    return "unknown"


def game_mode_label(mode: int) -> str:
    modes = {
        1: "All Pick",
        2: "Captains Mode",
        3: "Random Draft",
        4: "Single Draft",
        5: "All Random",
        22: "Ranked All Pick",
        23: "Turbo",
    }
    return modes.get(mode, f"Mode #{mode}" if mode else "All Pick")


def lane_role_label(role: int, is_roaming: bool) -> str:
    if is_roaming:
        return "Roaming / Support"
    mapping = {
        1: "Safe Lane",
        2: "Mid Lane",
        3: "Off Lane",
        4: "Jungle / Roam",
    }
    return mapping.get(role, "Flex / Unknown")


def tick_to_sec(match: Any, tick: int | None) -> int:
    if tick is None:
        return 0
    if getattr(match, "game_clock", None) is not None:
        sec = match.game_clock.game_seconds_at(tick)
        if sec is not None:
            return int(sec)
    start = getattr(match, "game_start_tick", None) or 0
    return int(round((tick - start) / 30.0))


def decompress_if_needed(file_path: Path) -> tuple[Path, Path | None]:
    """Decompress .bz2 or .zst archives to a temp .dem file if required."""
    lower = file_path.name.lower()
    if lower.endswith(".dem"):
        return file_path, None

    raw = file_path.read_bytes()
    decompressed: bytes | None = None

    if raw[:3] == b"BZh" or lower.endswith(".bz2"):
        decompressed = bz2.decompress(raw)
    elif raw[:4] == b"\x28\xb5\x2f\xfd" or lower.endswith(".zst"):
        try:
            from compression import zstd  # Python 3.14+ stdlib

            decompressed = zstd.decompress(raw)
        except ImportError:
            import zstandard  # fallback if installed

            decompressed = zstandard.ZstdDecompressor().decompress(raw)

    if decompressed is None:
        return file_path, None

    tmp = tempfile.NamedTemporaryFile(suffix=".dem", delete=False)
    tmp.write(decompressed)
    tmp.close()
    tmp_path = Path(tmp.name)
    return tmp_path, tmp_path


def hero_slug_from_npc(npc_name: str) -> str:
    prefix = "npc_dota_hero_"
    if npc_name.startswith(prefix):
        return npc_name[len(prefix) :]
    return npc_name


def clean_display_name(raw_name: str) -> str:
    if not raw_name:
        return "Unknown"
    if raw_name.startswith("npc_dota_hero_"):
        return constants.hero_display(raw_name)
    if raw_name.startswith("item_"):
        return constants.item_display(raw_name)
    try:
        ability = constants.ability_display(raw_name)
        if ability:
            return ability
    except Exception:
        pass
    return raw_name.replace("_", " ").title()


KEY_ACTIVE_ITEMS = {
    "item_black_king_bar",
    "item_blink",
    "item_overwhelming_blink",
    "item_swift_blink",
    "item_arcane_blink",
    "item_manta",
    "item_force_staff",
    "item_hurricane_pike",
    "item_glimmer_cape",
    "item_cyclone",
    "item_wind_waker",
    "item_lotus_orb",
    "item_pipe",
    "item_crimson_guard",
    "item_shivas_guard",
    "item_sheepstick",
    "item_orchid",
    "item_bloodthorn",
    "item_satanic",
    "item_ghost",
    "item_ethereal_blade",
    "item_smoke_of_deceit",
    "item_dust",
    "item_magic_wand",
    "item_magic_stick",
}


def serialize_match(match: Any, analysis: Any, source_path: Path, elapsed_ms: int) -> dict[str, Any]:
    active_players = [p for p in (match.players or []) if getattr(p, "hero_name", "")]
    if not active_players:
        active_players = list(match.players or [])
    players_by_id = {p.player_id: p for p in active_players}

    duration_sec = int(match.duration or round(match.duration_seconds) or 1)
    duration_min = max(duration_sec / 60.0, 1.0)

    # Minute timeline
    times_min = match.game_times_min or []
    radiant_gold_adv = match.radiant_gold_adv or []
    radiant_xp_adv = match.radiant_xp_adv or []
    minute_points: list[dict[str, Any]] = []

    max_len = max(len(times_min), len(radiant_gold_adv), len(radiant_xp_adv))
    for i in range(max_len):
        sec = times_min[i] if i < len(times_min) else i * 60
        minute = int(round(sec / 60))
        rad_nw = 0
        dire_nw = 0
        for p in active_players:
            nw_arr = p.net_worth_t_min or []
            val = int((nw_arr[i] if i < len(nw_arr) else (p.net_worth if i == max_len - 1 else 0)) or 0)
            if p.team == 2:
                rad_nw += val
            elif p.team == 3:
                dire_nw += val
        minute_points.append(
            {
                "minute": minute,
                "radiantGoldAdv": int((radiant_gold_adv[i] if i < len(radiant_gold_adv) else 0) or 0),
                "radiantXpAdv": int((radiant_xp_adv[i] if i < len(radiant_xp_adv) else 0) or 0),
                "radiantNetWorth": rad_nw,
                "direNetWorth": dire_nw,
            }
        )

    # Draft Picks & Bans
    draft_out = []
    for idx, ev in enumerate(getattr(match, "draft", []) or []):
        if not getattr(ev, "hero_name", ""):
            continue
        resolved_team = resolve_pick_team(ev, active_players)
        draft_out.append(
            {
                "order": idx + 1,
                "isPick": bool(ev.is_pick),
                "team": team_label(resolved_team),
                "heroDisplay": constants.hero_display(ev.hero_name),
                "heroSlug": hero_slug_from_npc(ev.hero_name),
            }
        )

    # Towers
    towers = []
    for t in getattr(match, "towers", []) or []:
        towers.append(
            {
                "timeSec": tick_to_sec(match, t.tick),
                "towerName": clean_display_name(t.tower_name),
                "team": team_label(t.team),
                "killerHero": clean_display_name(t.killer_source or t.killer) if (t.killer_source or t.killer) else None,
                "killerTeam": team_label(t.killer_team),
            }
        )

    # Barracks
    barracks = []
    for b in getattr(match, "barracks", []) or []:
        barracks.append(
            {
                "timeSec": tick_to_sec(match, b.tick),
                "barracksName": clean_display_name(b.barracks_name),
                "team": team_label(b.team),
            }
        )

    # Roshans + conversions
    rosh_conv_by_tick = {rc.rosh_tick: rc for rc in (getattr(analysis, "roshan_conversions", []) or [])}
    roshans = []
    for r in getattr(match, "roshans", []) or []:
        rc = rosh_conv_by_tick.get(r.tick)
        holder_hero = clean_display_name(rc.holder_name) if (rc and rc.holder_name) else None
        roshans.append(
            {
                "timeSec": tick_to_sec(match, r.tick),
                "killerHero": clean_display_name(r.killer_source or r.killer) if (r.killer_source or r.killer) else None,
                "killerTeam": team_label(rc.roshan_team if rc and rc.roshan_team else r.killer_team),
                "aegisHolderHero": holder_hero,
                "aegisOutcome": rc.aegis_fate if rc else None,
                "goldSwingAfter": None,
            }
        )

    # Tormentors
    tormentors = []
    for tm in getattr(match, "tormentors", []) or []:
        killer_hero = None
        if tm.killer_player_id is not None and tm.killer_player_id >= 0 and tm.killer_player_id in players_by_id:
            killer_hero = constants.hero_display(players_by_id[tm.killer_player_id].hero_name)
        elif tm.killer:
            killer_hero = clean_display_name(tm.killer)
        tormentors.append(
            {
                "timeSec": tick_to_sec(match, tm.tick),
                "killerHero": killer_hero,
                "killerTeam": team_label(tm.killer_team),
            }
        )

    # Smokes
    smoke_analyses = getattr(analysis, "smoke", []) or []
    smokes = []
    smokes_joined_by_pid: dict[int, int] = {p.player_id: 0 for p in active_players}
    for s in smoke_analyses:
        for member in (getattr(s, "members", None) or []):
            m_pid = getattr(member, "player_id", None)
            if m_pid is not None and m_pid in smokes_joined_by_pid:
                smokes_joined_by_pid[m_pid] += 1
        smokes.append(
            {
                "timeSec": tick_to_sec(match, s.activation_tick),
                "team": team_label(s.team),
                "activatorHero": clean_display_name(s.activator),
                "memberCount": len(s.members or []),
                "status": str(s.status),
                "resultedInFight": s.first_fight is not None,
            }
        )

    # Fights
    fights_raw = getattr(match, "fights", []) or []
    fights = []
    player_fight_participation: dict[int, int] = {p.player_id: 0 for p in active_players}
    multi_fights = [f for f in fights_raw if f.deaths >= 2]
    total_multi_fights = len(multi_fights)

    for idx, f in enumerate(fights_raw):
        participants = []
        gold_swing = 0
        for fp in f.players or []:
            p_obj = players_by_id.get(fp.player_id)
            if not p_obj:
                continue
            active = fp.deaths > 0 or fp.damage_dealt > 0 or fp.healing > 0 or len(fp.ability_uses) > 0
            if active:
                if f.deaths >= 2:
                    player_fight_participation[fp.player_id] = player_fight_participation.get(fp.player_id, 0) + 1
                p_team = team_label(p_obj.team)
                if p_team == "radiant":
                    gold_swing += int(fp.gold_delta)
                elif p_team == "dire":
                    gold_swing -= int(fp.gold_delta)
                participants.append(
                    {
                        "playerId": fp.player_id,
                        "heroDisplay": constants.hero_display(p_obj.hero_name),
                        "team": "radiant" if p_obj.team == 2 else "dire",
                        "deaths": int(fp.deaths),
                        "damageDealt": int(fp.damage_dealt),
                        "healing": int(fp.healing),
                        "goldDelta": int(fp.gold_delta),
                        "buybacks": int(fp.buybacks),
                    }
                )
        fights.append(
            {
                "id": idx + 1,
                "startSec": tick_to_sec(match, f.start_tick),
                "endSec": tick_to_sec(match, f.end_tick),
                "deaths": int(f.deaths),
                "radiantKills": int(f.radiant_kills),
                "direKills": int(f.dire_kills),
                "winner": f.winner if f.winner in ("radiant", "dire", "draw") else "unknown",
                "goldSwing": gold_swing,
                "participants": participants,
            }
        )

    # Players
    players_out = []
    rad_obs = rad_sen = rad_dew = 0
    dire_obs = dire_sen = dire_dew = 0

    hero_deaths_map: dict[str, list[int]] = {}
    for entry in getattr(match, "combat_log", []) or []:
        if (
            getattr(entry, "log_type", "") == "DEATH"
            and getattr(entry, "target_is_hero", False)
            and not getattr(entry, "target_is_illusion", False)
        ):
            t_name = getattr(entry, "target_name", "")
            if t_name.startswith("npc_dota_hero_"):
                hero_deaths_map.setdefault(t_name, []).append(tick_to_sec(match, entry.tick))

    for p in active_players:
        meta = constants.hero_meta(p.hero_name) or {}
        hero_disp = constants.hero_display(p.hero_name) if p.hero_name else f"Hero #{p.player_id + 1}"
        slug = hero_slug_from_npc(p.hero_name)
        team_str = "radiant" if p.team == 2 else "dire"

        if team_str == "radiant":
            rad_obs += int(p.obs_placed)
            rad_sen += int(p.sen_placed)
            rad_dew += int(p.observer_kills) + int(p.sentry_kills)
        else:
            dire_obs += int(p.obs_placed)
            dire_sen += int(p.sen_placed)
            dire_dew += int(p.observer_kills) + int(p.sentry_kills)

        total_gold_final = int(p.total_earned_gold_t_min[-1]) if p.total_earned_gold_t_min else int(p.net_worth)
        total_xp_final = int(p.total_earned_xp_t_min[-1]) if p.total_earned_xp_t_min else 0
        gpm = int(getattr(p, "gold_per_min", 0) or round(total_gold_final / duration_min))
        xpm = int(getattr(p, "xp_per_min", 0) or round(total_xp_final / duration_min))

        hero_dmg = int(getattr(p, "hero_damage", 0) or 0)
        if hero_dmg == 0:
            hero_dmg = int(p.total_hero_damage_t_min[-1]) if p.total_hero_damage_t_min else int(
                sum(v for k, v in (p.damage or {}).items() if k.startswith("npc_dota_hero_"))
            )

        hero_heal = int(getattr(p, "hero_healing", 0) or 0)
        if hero_heal == 0:
            hero_heal = int(p.total_hero_healing_t_min[-1]) if p.total_hero_healing_t_min else int(sum((p.healing or {}).values()))

        tower_dmg = int(getattr(p, "tower_damage", 0) or 0)
        if tower_dmg == 0:
            tower_dmg = int(sum(v for k, v in (p.damage or {}).items() if "tower" in k or "rax" in k or "fort" in k))

        dmg_taken_total = int(sum((p.damage_taken or {}).values()))

        inflictors = sorted(
            [{"key": k, "displayName": clean_display_name(k), "damage": int(v)} for k, v in (p.damage_inflictor or {}).items() if v > 0],
            key=lambda x: x["damage"],
            reverse=True,
        )[:6]

        final_items = [
            {
                "slot": int(slot),
                "key": item_key,
                "displayName": constants.item_display(item_key) or item_key,
            }
            for slot, item_key in sorted((p.final_items or {}).items())
            if item_key and item_key != "item_empty"
        ]

        ignored_consumables = {
            "tango", "clarity", "flask", "faerie_fire", "enchanted_mango",
            "branches", "ward_observer", "ward_sentry", "smoke_of_deceit",
            "dust", "tpscroll", "blood_grenade", "famango",
        }
        key_purchases = []
        for pur in p.purchase_log or []:
            key = getattr(pur, "value_name", "") or ""
            if not key:
                continue
            clean_key = key[5:] if key.startswith("item_") else key
            if clean_key in ignored_consumables:
                continue
            t_sec = getattr(pur, "game_time_s", None)
            if t_sec is None:
                t_sec = tick_to_sec(match, getattr(pur, "tick", 0))
            key_purchases.append(
                {
                    "timeSec": int(t_sec),
                    "key": f"item_{clean_key}" if not key.startswith("item_") else key,
                    "displayName": constants.item_display(clean_key) or clean_key,
                }
            )

        minute_series = []
        n_mins = len(p.game_times_min or [])
        for idx_m in range(n_mins):
            minute_series.append(
                {
                    "minute": int(round((p.game_times_min[idx_m] or 0) / 60)),
                    "netWorth": int((p.net_worth_t_min[idx_m] if idx_m < len(p.net_worth_t_min) else 0) or 0),
                    "totalGold": int((p.total_earned_gold_t_min[idx_m] if idx_m < len(p.total_earned_gold_t_min) else 0) or 0),
                    "totalXp": int((p.total_earned_xp_t_min[idx_m] if idx_m < len(p.total_earned_xp_t_min) else 0) or 0),
                    "lastHits": int((p.lh_t_min[idx_m] if idx_m < len(p.lh_t_min) else 0) or 0),
                    "denies": int((p.dn_t_min[idx_m] if idx_m < len(p.dn_t_min) else 0) or 0),
                    "heroDamage": int((p.total_hero_damage_t_min[idx_m] if idx_m < len(p.total_hero_damage_t_min) else 0) or 0),
                }
            )

        max_hit = None
        if p.max_hero_hit:
            mh = p.max_hero_hit
            inf_name = mh.get("inflictor") or "Auto Attack"
            max_hit = {
                "timeSec": int(mh.get("time", 0) or 0),
                "inflictor": clean_display_name(inf_name),
                "value": int(mh.get("value", 0) or 0),
            }

        kda = round((p.kills + p.assists) / max(1, p.deaths), 2)
        tf_part = getattr(p, "teamfight_participation", None)
        if tf_part and tf_part > 0:
            fight_pct = int(round(float(tf_part) * 100))
        elif total_multi_fights > 0:
            fight_pct = int(round((player_fight_participation.get(p.player_id, 0) / total_multi_fights) * 100))
        else:
            fight_pct = int(round(((p.kills + p.assists) / max(1, match.radiant_score if team_str == "radiant" else match.dire_score)) * 100))

        # Gold ledger & pro telemetry
        ledger_final = getattr(getattr(p, "gold_ledger", None), "final", None)
        gold_lost_death = int(getattr(ledger_final, "lost_to_death", 0) or 0) if ledger_final else 0
        gold_sources = {
            "heroKills": int(getattr(ledger_final, "hero_kill_gold", 0) or 0) if ledger_final else 0,
            "laneCreeps": int(getattr(ledger_final, "creep_kill_gold", 0) or 0) if ledger_final else 0,
            "neutrals": int(getattr(ledger_final, "neutral_kill_gold", 0) or 0) if ledger_final else 0,
            "buildings": int(getattr(ledger_final, "building_gold", 0) or 0) if ledger_final else 0,
            "supportSpent": int(getattr(ledger_final, "spent_on_support", 0) or 0) if ledger_final else 0,
        }

        killed_by = sorted(
            [
                {"heroDisplay": clean_display_name(k), "count": int(v)}
                for k, v in (getattr(p, "killed_by", None) or {}).items()
                if k.startswith("npc_dota_hero_") and v > 0
            ],
            key=lambda x: x["count"],
            reverse=True,
        )[:4]

        top_dmg_targets = sorted(
            [
                {"heroDisplay": clean_display_name(k), "damage": int(v)}
                for k, v in (p.damage or {}).items()
                if k.startswith("npc_dota_hero_") and v > 0
            ],
            key=lambda x: x["damage"],
            reverse=True,
        )[:4]

        top_dmg_received = sorted(
            [
                {"heroDisplay": clean_display_name(k), "damage": int(v)}
                for k, v in (p.damage_taken or {}).items()
                if k.startswith("npc_dota_hero_") and v > 0
            ],
            key=lambda x: x["damage"],
            reverse=True,
        )[:4]

        key_item_uses = sorted(
            [
                {"key": k, "displayName": constants.item_display(k), "uses": int(v)}
                for k, v in (p.item_uses or {}).items()
                if k in KEY_ACTIVE_ITEMS and v > 0
            ],
            key=lambda x: x["uses"],
            reverse=True,
        )[:10]

        buyback_events = [
            {"timeSec": tick_to_sec(match, bb.tick), "cost": int(bb.cost)}
            for bb in (getattr(p, "buybacks", None) or [])
        ]

        # Early laning items (0-600s) & 10m kills/deaths + phase kills
        death_secs = sorted(hero_deaths_map.get(p.hero_name, []))
        early_deaths_10m = sum(1 for ts in death_secs if ts <= 600)

        early_kills_10m = 0
        phase_kills = {"early": 0, "mid": 0, "late": 0}
        for k_entry in getattr(p, "kills_log", []) or []:
            if getattr(k_entry, "target_is_hero", False) and not getattr(k_entry, "target_is_illusion", False):
                t_name = getattr(k_entry, "target_name", "")
                if t_name.startswith("npc_dota_hero_"):
                    k_sec = tick_to_sec(match, getattr(k_entry, "tick", 0))
                    if k_sec <= 600:
                        early_kills_10m += 1
                        phase_kills["early"] += 1
                    elif k_sec <= 1500:
                        phase_kills["mid"] += 1
                    else:
                        phase_kills["late"] += 1

        early_items_10m = []
        seen_early = set()
        for kp in key_purchases:
            if kp["timeSec"] <= 660 and kp["displayName"] not in seen_early:
                seen_early.add(kp["displayName"])
                early_items_10m.append(kp["displayName"])

        # Spatial movement profile from position_log using gem.region_of
        pos_log = getattr(p, "position_log", None) or []
        rad_half = dire_half = river_cnt = total_pos = 0
        if pos_log:
            step = max(1, len(pos_log) // 300)
            for _tk, px, py in pos_log[::step]:
                reg = gem.region_of(px, py)
                total_pos += 1
                if reg in ("river", "top_lotus", "bottom_lotus"):
                    river_cnt += 1
                elif reg == "radiant_half":
                    rad_half += 1
                elif reg == "dire_half":
                    dire_half += 1

        if total_pos > 0:
            rad_pct = round((rad_half / total_pos) * 100)
            dire_pct = round((dire_half / total_pos) * 100)
            riv_pct = max(0, 100 - rad_pct - dire_pct)
        else:
            rad_pct = 55 if team_str == "radiant" else 25
            dire_pct = 25 if team_str == "radiant" else 55
            riv_pct = 20

        enemy_pct = dire_pct if team_str == "radiant" else rad_pct
        smokes_joined = smokes_joined_by_pid.get(p.player_id, 0)
        rotation_score = min(
            100,
            int(round(riv_pct * 1.4 + enemy_pct * 0.7 + smokes_joined * 10 + (20 if p.is_roaming else 0))),
        )

        players_out.append(
            {
                "playerId": int(p.player_id),
                "team": team_str,
                "heroName": p.hero_name,
                "heroDisplay": hero_disp,
                "heroSlug": slug,
                "primaryAttr": meta.get("primary_attr", "unknown"),
                "roles": meta.get("roles", []),
                "playerName": p.player_name or f"Player {p.player_id + 1}",
                "kills": int(p.kills or 0),
                "deaths": int(p.deaths or 0),
                "assists": int(p.assists or 0),
                "kda": kda,
                "netWorth": int(p.net_worth or 0),
                "gpm": gpm,
                "xpm": xpm,
                "lastHits": int(p.last_hits or 0),
                "denies": int(p.denies or 0),
                "level": int(p.level or 1),
                "lane": int(p.lane or 0),
                "laneRole": int(p.lane_role or 0),
                "laneRoleLabel": lane_role_label(int(p.lane_role or 0), bool(p.is_roaming)),
                "isRoaming": bool(p.is_roaming),
                "laneLastHits": int(p.lane_last_hits or 0),
                "laneDenies": int(p.lane_denies or 0),
                "laneEfficiencyPct": int(p.lane_efficiency_pct or 0),
                "laneGoldAdv": int(p.lane_gold_adv) if p.lane_gold_adv is not None else None,
                "laneXpAdv": int(p.lane_xp_adv) if p.lane_xp_adv is not None else None,
                "laneTotalGold": int(getattr(p, "lane_total_gold", 0) or 0),
                "laneTotalXp": int(getattr(p, "lane_total_xp", 0) or 0),
                "earlyKills10m": early_kills_10m,
                "earlyDeaths10m": early_deaths_10m,
                "earlyItems10m": early_items_10m[:8],
                "smokesJoined": smokes_joined,
                "movementProfile": {
                    "radiantHalfPct": rad_pct,
                    "direHalfPct": dire_pct,
                    "riverPct": riv_pct,
                    "enemyHalfPct": enemy_pct,
                    "rotationScore": rotation_score,
                    "phaseKills": phase_kills,
                },
                "heroDamage": hero_dmg,
                "towerDamage": tower_dmg,
                "heroHealing": hero_heal,
                "stunsDealt": round(float(p.stuns_dealt or 0.0), 1),
                "obsPlaced": int(p.obs_placed),
                "senPlaced": int(p.sen_placed),
                "obsKilled": int(p.observer_kills),
                "senKilled": int(p.sentry_kills),
                "campsStacked": int(p.camps_stacked),
                "creepsStacked": int(p.creeps_stacked),
                "runePickups": int(p.rune_pickups),
                "towerKills": int(p.tower_kills),
                "roshanKills": int(p.roshan_kills),
                "courierKills": int(p.courier_kills),
                "buybackCount": len(p.buybacks or []),
                "damageByType": {
                    "physical": int((p.damage_by_type or {}).get("physical", 0)),
                    "magical": int((p.damage_by_type or {}).get("magical", 0)),
                    "pure": int((p.damage_by_type or {}).get("pure", 0)),
                },
                "damageTakenTotal": dmg_taken_total,
                "topInflictors": inflictors,
                "maxHeroHit": max_hit,
                "finalItems": final_items,
                "keyPurchases": key_purchases[:30],
                "minuteSeries": minute_series,
                "farmBreakdown": {
                    "laneKills": int(p.lane_kills),
                    "neutralKills": int(p.neutral_kills),
                    "ancientKills": int(p.ancient_kills),
                },
                "fightParticipationPct": min(100, fight_pct),
                "deathsTimestamps": death_secs,
                "lifeStateDeadSec": int(getattr(p, "life_state_dead", 0) or 0),
                "goldLostToDeath": gold_lost_death,
                "goldSources": gold_sources,
                "killedBy": killed_by,
                "topDamageTargets": top_dmg_targets,
                "topDamageReceivedFrom": top_dmg_received,
                "keyItemUses": key_item_uses,
                "tpScrollsBought": int(getattr(p, "purchase_tpscroll", 0) or 0),
                "buybacks": buyback_events,
                "hasShard": bool(getattr(p, "aghanims_shard", 0) == 1),
                "hasAghs": bool(getattr(p, "aghanims_scepter", 0) == 1),
                "firstBloodClaimed": bool(getattr(p, "firstblood_claimed", 0) == 1),
            }
        )

    uid_seed = f"{match.match_id}-{source_path.name}-{source_path.stat().st_size}".encode()
    doc_id = hashlib.sha1(uid_seed).hexdigest()[:12]

    return {
        "id": f"match_{match.match_id or doc_id}_{doc_id[:6]}",
        "matchId": int(match.match_id or 0),
        "sourceFileName": source_path.name,
        "sourceFilePath": str(source_path),
        "analyzedAt": datetime.now(timezone.utc).isoformat(),
        "isSample": False,
        "gameMode": int(match.game_mode or 0),
        "gameModeLabel": game_mode_label(int(match.game_mode or 0)),
        "durationSeconds": duration_sec,
        "radiantWin": match.radiant_win,
        "radiantScore": int(match.radiant_score),
        "direScore": int(match.dire_score),
        "firstBloodTime": int(match.first_blood_time or 0),
        "radiantTeamName": match.radiant_team_name or "Radiant",
        "direTeamName": match.dire_team_name or "Dire",
        "minutePoints": minute_points,
        "draft": draft_out,
        "towers": towers,
        "barracks": barracks,
        "roshans": roshans,
        "tormentors": tormentors,
        "smokes": smokes,
        "fights": fights,
        "visionSummary": {
            "radiantObsPlaced": rad_obs,
            "direObsPlaced": dire_obs,
            "radiantSenPlaced": rad_sen,
            "direSenPlaced": dire_sen,
            "radiantDewards": rad_dew,
            "direDewards": dire_dew,
        },
        "players": players_out,
        "parseTimeMs": elapsed_ms,
    }


def parse_file(file_path_str: str) -> dict[str, Any]:
    source_path = Path(file_path_str)
    if not source_path.exists():
        raise FileNotFoundError(f"Replay file not found: {source_path}")

    t0 = time.perf_counter()
    emit_progress(12, "Menyiapkan file replay Dota 2...")
    dem_path, tmp_cleanup = decompress_if_needed(source_path)

    try:
        emit_progress(30, "Membaca stream Source 2 & combat log...")
        match = gem.parse(str(dem_path))
        emit_progress(72, "Menganalisis Roshan, Smoke, Draft, dan Teamfight...")
        analysis = gem.analyze(match)
        emit_progress(90, "Menyusun data telemetri pro pertandingan...")
        elapsed_ms = int((time.perf_counter() - t0) * 1000)
        payload = serialize_match(match, analysis, source_path, elapsed_ms)
        emit_progress(100, "Parsing selesai!")
        return payload
    finally:
        if tmp_cleanup is not None and tmp_cleanup.exists():
            try:
                os.unlink(tmp_cleanup)
            except OSError:
                pass


def main() -> int:
    if len(sys.argv) < 2:
        print(json.dumps({"type": "error", "message": "Usage: parse_replay.py <path-to-dem>"}))
        return 1

    try:
        payload = parse_file(sys.argv[1])
        print(json.dumps({"type": "result", "data": payload}), flush=True)
        return 0
    except Exception as exc:
        print(json.dumps({"type": "error", "message": str(exc)}), flush=True)
        return 1


if __name__ == "__main__":
    raise SystemExit(main())
