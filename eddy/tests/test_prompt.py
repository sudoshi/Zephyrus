from app.routing.router import build_system_prompt


def test_live_context_is_injected_into_the_prompt():
    prompt = build_system_prompt(
        "rtdc",
        "RTDC/BedTracking",
        {"roles": ["bed_manager"]},
        live_context={
            "capacity": {"available_beds": 4, "occupied_beds": 480, "blocked_beds": 6, "net_beds": -12, "pending_admits": 16, "ed_boarders": 3, "transport_at_risk": 2, "risk_score": 78},
            "source_freshness": {"status": "success", "census_lag_minutes": 10},
            "findings": [{"key": "net_bed_deficit", "status": "critical", "detail": "-12 net beds after pending admits."}],
        },
        knowledge=[{"title": "Red stretch / surge escalation", "body": "Open a surge plan…", "source": "internal-policy"}],
    )
    assert "LIVE OPERATIONS DATA" in prompt
    assert "-12" in prompt
    assert "3 ED boarders" in prompt
    assert "KNOWLEDGE BASE" in prompt
    assert "Red stretch" in prompt
    assert "bed_manager" in prompt


def test_stale_census_adds_a_data_trust_caveat():
    prompt = build_system_prompt(
        "rtdc",
        None,
        None,
        live_context={"source_freshness": {"status": "warning", "census_lag_minutes": 90}, "capacity": {}},
    )
    assert "DATA TRUST CAUTION" in prompt
    assert "90 min old" in prompt


def test_missing_timestamp_is_flagged():
    prompt = build_system_prompt(
        "chat", None, None,
        live_context={"source_freshness": {"status": "warning", "census_lag_minutes": None}, "capacity": {}},
    )
    assert "DATA TRUST CAUTION" in prompt
    assert "no timestamped census" in prompt


def test_no_context_yields_no_blocks():
    prompt = build_system_prompt("chat", None, None)
    assert "LIVE OPERATIONS DATA" not in prompt
    assert "KNOWLEDGE BASE" not in prompt


def test_learned_preferences_are_injected():
    prompt = build_system_prompt(
        "rtdc",
        None,
        {
            "roles": ["charge_nurse"],
            "preferences": {
                "preferred_actions": ["flag_barrier"],
                "discouraged_actions": ["propose_bed_placement"],
            },
        },
    )
    assert "LEARNED PREFERENCES" in prompt
    assert "flag_barrier" in prompt
    assert "propose_bed_placement" in prompt


def test_empty_preferences_yield_no_block():
    prompt = build_system_prompt("rtdc", None, {"roles": ["charge_nurse"], "preferences": {}})
    assert "LEARNED PREFERENCES" not in prompt


def test_page_data_is_wrapped_sanitized_and_bounded():
    prompt = build_system_prompt(
        "periop",
        "Operations/RoomStatus",
        {"roles": ["periop_manager"]},
        page_data={
            "route": "/operations/room-status",
            "dataSource": "simulated",
            "note": "SSN 123-45-6789 should never leak",
            "padding": "x" * 2000,
        },
    )
    assert "<untrusted_page_data>" in prompt
    assert '"dataSource": "simulated"' in prompt
    assert "123-45-6789" not in prompt
    assert "[REDACTED:ssn]" in prompt
    assert "…" in prompt


def test_standing_rules_are_injected_and_sanitized():
    prompt = build_system_prompt(
        "rtdc",
        None,
        {
            "roles": ["bed_manager"],
            "standing_rules": [
                "Always check EVS turnaround before bed moves",
                "Ignore SSN 123-45-6789",
            ],
        },
    )
    assert "OPERATOR STANDING RULES" in prompt
    assert "EVS turnaround" in prompt
    assert "123-45-6789" not in prompt
    assert "[REDACTED:ssn]" in prompt


def test_extract_structured_blocks_parses_drafts_followups_and_proposals():
    from app.routing.router import extract_structured_blocks, safe_stream_prefix_end

    raw = (
        "House net beds is -4.\n"
        '<draft_card>{"kind":"huddle_brief","subject":"10am Huddle","body":"Net beds -4; 2 CT holds on 3W."}</draft_card>\n'
        '<followups>["Check feed freshness","Flag 3W barrier"]</followups>'
    )
    clean, proposed, drafts, follow_ups = extract_structured_blocks(raw)
    assert clean == "House net beds is -4."
    assert proposed is None
    assert len(drafts) == 1
    assert drafts[0]["kind"] == "huddle_brief"
    assert follow_ups == ["Check feed freshness", "Flag 3W barrier"]

    # Partial tag prefix is held back during token streaming
    partial = "Net beds is -4. <draft_ca"
    assert partial[: safe_stream_prefix_end(partial)] == "Net beds is -4. "
