"""Unit tests for python/parse_replay.py using a synthetic ParsedMatch."""

from __future__ import annotations

import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))

from gem.analysis.bundle import MatchAnalysis
from gem.extractors.draft import DraftEvent
from gem.results.models import BuybackEvent, GoldLedger, GoldLedgerSnapshot, ParsedMatch, ParsedPlayer

from parse_replay import clean_display_name, hero_slug_from_npc, serialize_match


def test_helpers() -> None:
    assert hero_slug_from_npc("npc_dota_hero_juggernaut") == "juggernaut"
    assert clean_display_name("npc_dota_hero_axe") == "Axe"
    assert clean_display_name("item_blink") == "Blink Dagger"


def test_serialize_synthetic_match() -> None:
    players = []
    heroes = [
        "npc_dota_hero_juggernaut",
        "npc_dota_hero_puck",
        "npc_dota_hero_axe",
        "npc_dota_hero_rubick",
        "npc_dota_hero_crystal_maiden",
        "npc_dota_hero_antimage",
        "npc_dota_hero_invoker",
        "npc_dota_hero_mars",
        "npc_dota_hero_lion",
        "npc_dota_hero_jakiro",
    ]
    for i, hero in enumerate(heroes):
        ledger = GoldLedger(
            final=GoldLedgerSnapshot(
                tick=54000,
                game_time_s=1800,
                hero_kill_gold=3200,
                creep_kill_gold=9000,
                neutral_kill_gold=4500,
                building_gold=1400,
                spent_on_support=950,
                lost_to_death=1100,
            )
        )
        p = ParsedPlayer(
            player_id=i,
            hero_name=hero,
            player_name=f"Player_{i}",
            team=2 if i < 5 else 3,
            kills=5 + i,
            deaths=3,
            assists=10,
            net_worth=18000 + i * 500,
            last_hits=220 if i < 3 or (5 <= i < 8) else 45,
            denies=12,
            level=22,
            lane=1,
            lane_role=1 if i in (0, 5) else 2 if i in (1, 6) else 3,
            lane_last_hits=65,
            lane_denies=9,
            lane_efficiency_pct=78,
            total_earned_gold_t_min=[500, 4200, 12000, 21000],
            total_earned_xp_t_min=[400, 3900, 13000, 24000],
            net_worth_t_min=[600, 4000, 11000, 19500],
            lh_t_min=[0, 58, 150, 220],
            dn_t_min=[0, 8, 11, 12],
            total_hero_damage_t_min=[0, 2500, 14000, 28000],
            game_times_min=[0, 600, 1200, 1800],
            final_items={0: "item_power_treads", 1: "item_black_king_bar"},
            item_uses={"item_black_king_bar": 6},
            killed_by={"npc_dota_hero_antimage": 2},
            gold_ledger=ledger,
            buybacks=[BuybackEvent(tick=45000, player_slot=i, cost=1400, net_worth=15000)],
            lane_total_gold=4200,
            lane_total_xp=3900,
            position_log=[(300, -5000.0, -4800.0), (18000, 0.0, 0.0), (42000, 4800.0, 4500.0)],
        )
        p.life_state_dead = 140
        p.purchase_tpscroll = 7
        players.append(p)

    match = ParsedMatch(
        match_id=8123456789,
        game_mode=22,
        radiant_win=True,
        duration=1800,
        radiant_score=34,
        dire_score=25,
        first_blood_time=112,
        players=players,
        game_times_min=[0, 600, 1200, 1800],
        radiant_gold_adv=[0, 1200, -800, 8500],
        radiant_xp_adv=[0, 900, -400, 7200],
        draft=[
            DraftEvent(tick=100, slot_index=0, hero_id=8, hero_name="npc_dota_hero_juggernaut", is_pick=True, team=2),
            DraftEvent(tick=200, slot_index=1, hero_id=1, hero_name="npc_dota_hero_antimage", is_pick=True, team=3),
        ],
    )

    dummy_path = Path(__file__).resolve()
    payload = serialize_match(match, MatchAnalysis(), dummy_path, 42)
    assert payload["matchId"] == 8123456789
    assert payload["radiantWin"] is True
    assert len(payload["players"]) == 10
    assert payload["players"][0]["heroDisplay"] == "Juggernaut"
    assert payload["players"][0]["lifeStateDeadSec"] == 140
    assert payload["players"][0]["goldLostToDeath"] == 1100
    assert payload["players"][0]["tpScrollsBought"] == 7
    assert payload["players"][0]["keyItemUses"][0]["uses"] == 6
    assert payload["players"][0]["laneTotalGold"] == 4200
    assert "movementProfile" in payload["players"][0]
    assert len(payload["draft"]) == 2
    assert len(payload["minutePoints"]) == 4


if __name__ == "__main__":
    test_helpers()
    test_serialize_synthetic_match()
    print("All Python parser serialization tests passed.")
