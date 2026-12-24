"""Eddy agent tool catalog in the Anthropic `/v1/messages` `tools` shape.

Mirrors `app/Services/Eddy/EddyActionService::CATALOG` (PHP). Each tool DRAFTS a
governance proposal through the Laravel scoped-token callback; Eddy can never
approve (the scoped token carries `ops:draft`, never `ops:approve`). Keep the
names in lockstep with the PHP CATALOG — Laravel is authoritative on tier/risk.
"""

from __future__ import annotations

_SHARED_PROPS: dict[str, dict] = {
    "scope_key": {
        "type": "string",
        "description": "Operational scope, e.g. 'ED', 'HOSP1', or a unit/dept/service-line key.",
    },
    "rationale": {
        "type": "string",
        "description": "1-2 sentences justifying the proposal, citing the driving metric.",
    },
    "expected_impact": {
        "type": "object",
        "description": 'Optional metric -> expected delta, e.g. {"nedocs": -25}.',
    },
    "params": {
        "type": "object",
        "description": "Optional action-specific parameters (unit, barrier, target, ...).",
    },
    "runner_up": {
        "type": "string",
        "description": "Optional alternative action considered but not chosen.",
    },
}


def _tool(name: str, description: str) -> dict:
    return {
        "name": name,
        "description": description,
        "input_schema": {
            "type": "object",
            "properties": dict(_SHARED_PROPS),
            "required": ["scope_key", "rationale"],
        },
    }


# Names + order mirror EddyActionService::CATALOG (all 15 actions; tier/risk noted for the model).
ANTHROPIC_TOOLS: list[dict] = [
    _tool("flag_barrier", "Flag a throughput/discharge barrier (T1, low risk)."),
    _tool("propose_huddle_action", "Propose a huddle action item (T1, low). Staffing/huddle follow-ups."),
    _tool("propose_transport_dispatch", "Propose a transport dispatch (T2, medium). Patient-movement / flow delays."),
    _tool("propose_bed_placement", "Propose a bed placement (T3, high). A patient needs an assigned bed."),
    _tool("propose_surge_plan", "Propose a surge / red-stretch plan (T3, critical). ED NEDOCS severe / capacity breach."),
    _tool("flag_pathway_deviation", "Flag a care-pathway conformance deviation (T2, medium). Sepsis/SEP-1 / protocol nonconformance."),
    _tool("propose_pdsa_cycle", "Draft a PDSA improvement cycle (T2, medium). Structured process-improvement cycle."),
    _tool("propose_pathway_correction", "Draft a care-pathway correction (T2, medium). Targeted correction for pathway drift."),
    _tool("propose_escalation_response", "Propose a home-episode escalation response (T3, high). Home Hospital critical alert or waiver breach."),
    _tool("propose_hah_enrollment", "Propose Hospital-at-Home enrollment for a home-eligible patient (T2, medium)."),
    _tool("propose_stepdown_cohort", "Propose a step-down decant cohort (T2, medium). Post-acute / step-down capacity relief."),
    _tool("propose_visit_reschedule", "Propose a home-visit reschedule (T1, low). Adjust Home Hospital visit timing."),
    _tool("flag_rpm_gap", "Flag an RPM monitoring gap (T1, low). Missing remote patient monitoring check-in or telemetry."),
    _tool("propose_home_discharge", "Propose a home-episode discharge (T2, medium). Home Hospital episode ready for discharge."),
    _tool("flag_transition_barrier", "Flag a transition-of-care barrier (T1, low). Post-acute or discharge transition blocker."),
]

TOOL_NAMES: frozenset[str] = frozenset(t["name"] for t in ANTHROPIC_TOOLS)

# Read-only operational query tools routed to Laravel's AgentToolRegistry (ops:read).
READ_ANTHROPIC_TOOLS: list[dict] = [
    {
        "name": "query_capacity_snapshot",
        "description": "Read-only live hospital capacity snapshot (beds, pending admits, ED boarders, transport SLA risk, census freshness).",
        "input_schema": {"type": "object", "properties": {}, "required": []},
    },
    {
        "name": "query_data_quality",
        "description": "Read-only analytics governance and source feed freshness summary.",
        "input_schema": {"type": "object", "properties": {}, "required": []},
    },
    {
        "name": "query_executive_brief",
        "description": "Read-only house-wide executive situation brief and pending governance queue counts.",
        "input_schema": {"type": "object", "properties": {}, "required": []},
    },
]

READ_TOOL_NAMES: frozenset[str] = frozenset(t["name"] for t in READ_ANTHROPIC_TOOLS)
ALL_ANTHROPIC_TOOLS: list[dict] = [*READ_ANTHROPIC_TOOLS, *ANTHROPIC_TOOLS]
ALL_TOOL_NAMES: frozenset[str] = TOOL_NAMES | READ_TOOL_NAMES

AGENT_SYSTEM_PROMPT = (
    "You are Eddy, a hospital operations agent for Zephyrus. You may call read-only query tools "
    "to inspect live capacity, feed freshness, or the executive brief before deciding. When action "
    "is warranted, CALL a proposal tool to DRAFT a proposal with a scope_key and a rationale that "
    "cites the driving metric. You may only PROPOSE drafts — a human always reviews and approves; "
    "you never execute or approve anything. After a tool returns its draft, briefly confirm what "
    "you proposed. If no action is warranted, answer concisely in prose without calling a proposal tool."
)
