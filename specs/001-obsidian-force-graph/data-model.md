# CDF Data Model: Obsidian Force-Directed Graph

**Feature**: [spec.md](./spec.md)  
**Created**: 2026-07-26  
**Status**: Draft

## Spaces

| Space | Purpose | Owner |
|-------|---------|-------|
| User-selected | Instance data for the active data model | Customer / project |

## Data Models Used

| Data Model | Space | Version | Role |
|------------|-------|---------|------|
| User-selected | User-selected | User-selected | read |

## Views

This feature does not depend on specific views. At runtime the app introspects the selected data model and loads view definitions via `POST /models/views/byids`.

**Properties used**: `name`, `title` (for node labels); all properties returned by expansion queries for the property panel.

**Filters applied when querying**: User-controlled via Sidebar (view type visibility) and GraphSettingsPanel (search, orphans, local depth).

## Relationships / Edges

| From Type | Edge Type | To Type | Description |
|-----------|-----------|---------|-------------|
| Any node view | CDF edge instances | Any node view | Typed edge connections from `instances/query` |
| Any node view | Direct relation (virtual) | Any node view | Synthetic edges from DR property traversal |

## Access Control

- **Read**: User-selected instance spaces; standard CDF data modeling read capabilities via `@cognite/app-sdk` auth.
- **Write**: None — this feature is read-only.
