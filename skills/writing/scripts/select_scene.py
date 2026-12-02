"""Choose a prose deliverable from a structured writing intent (standard library)."""
from __future__ import annotations

import argparse
import json
from functools import lru_cache
from pathlib import Path


@lru_cache(maxsize=1)
def _catalog():
    source = Path(__file__).resolve().parents[1] / "references" / "scenarios.json"
    return json.loads(source.read_text(encoding="utf-8"))


def choose_scene(intent: dict) -> str | None:
    """For an already identified writing task, return its single owner or None."""
    catalog = _catalog()
    scenes = catalog["scenarios"]
    explicit = intent.get("writing_scene")
    if explicit:
        return next((row["id"] for row in scenes if row["id"] == explicit), None)
    for level in catalog["intent_precedence"]:
        matches = [
            row["id"] for row in scenes
            if any(intent.get(key) in row["signals"].get(key, []) for key in level)
        ]
        if matches:
            return matches[0] if len(matches) == 1 else None
    purpose = intent.get("purpose")
    if purpose:
        defaults = [row["id"] for row in scenes if purpose in row["default_for_purposes"]]
        return defaults[0] if len(defaults) == 1 else None
    if not intent.get("genre") and not intent.get("artifact"):
        return next((row["id"] for row in scenes
                     if intent.get("domain") in row.get("fallback_domains", [])), None)
    return None


def choose_audience(intent: dict) -> str | None:
    """Select an explicitly evidenced audience level for a public article."""
    scene = next((row for row in _catalog()["scenarios"] if row["id"] == choose_scene(intent)), None)
    return next((row["id"] for row in (scene or {}).get("audiences", [])
                 if row["id"] == intent.get("reader_level")), None)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("intent", help="JSON object for the requested writing task")
    args = parser.parse_args()
    try:
        request = json.loads(args.intent)
        if not isinstance(request, dict):
            raise ValueError("intent must be an object")
    except ValueError as error:
        parser.error(str(error))
    print(json.dumps({"scene": choose_scene(request), "audience": choose_audience(request)}))
