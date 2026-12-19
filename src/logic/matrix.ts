import type { Matrix } from "@/hooks/useYAMLParser.ts";
import { objectEntries } from "@/utils.ts";

type MatrixAction = {
	type: "add" | "edit" | "remove";
	details: (Record<string, string> | string)[];
};

const hasNoConflict = (
	include: Record<string, string>,
	entry: Record<string, string>,
	original: Record<string, string[]>,
): boolean => {
	const originalEntries = objectEntries(original);
	if (originalEntries.length === 0) {
		return false;
	}

	for (const [key, allowed] of originalEntries) {
		const includeValue = include[key];
		const entryValue = entry[key];
		if (includeValue === undefined || entryValue === undefined) {
			continue;
		}
		if (includeValue !== entryValue || !allowed.includes(includeValue)) {
			return false;
		}
	}
	return true;
};

export type ExpandedMatrix = {
	states: Record<string, string>[];
	actions: MatrixAction[];
};

export const expandMatrix = ({
	entries,
	include,
	exclude,
	// biome-ignore lint/complexity/noExcessiveCognitiveComplexity: is ok
}: Matrix): ExpandedMatrix => {
	let state: Record<string, string>[] = [];
	const factions: MatrixAction[] = [];

	for (const [key, values] of objectEntries(entries).toSorted(([a], [b]) =>
		a.localeCompare(b),
	)) {
		if (state.length === 0) {
			for (const value of values) {
				state.push({ [key]: value });
			}
			continue;
		}

		const newState: Record<string, string>[] = [];
		for (const entry of state) {
			for (const value of values) {
				newState.push({ ...entry, [key]: value });
			}
		}
		state = newState;
	}

	if (exclude !== undefined) {
		for (const entry of exclude) {
			state = state.filter((stateEntry) => {
				const allPropertiesMatch = Object.entries(entry).every(
					([key, value]) => stateEntry[key] === value,
				);
				if (allPropertiesMatch) {
					factions.push({
						details: [
							"removed",
							{ ...stateEntry },
							"because it matched",
							entry,
						],
						type: "remove",
					});
				}
				return !allPropertiesMatch;
			});
		}
	}

	const added: Record<string, string>[] = [];
	if (include !== undefined) {
		for (const entry of include) {
			let matched = false;
			for (const stateEntry of state) {
				if (!hasNoConflict(entry, stateEntry, entries)) {
					continue;
				}

				const orig = { ...stateEntry };
				const newValues: Record<string, string> = {};
				for (const [key, values] of objectEntries(entry)) {
					if (stateEntry[key] !== values) {
						newValues[key] = values;
					}
					stateEntry[key] = values;
				}
				factions.push({
					details: [
						"changed",
						newValues,
						"in",
						orig,
						"because it matched",
						entry,
					],
					type: "edit",
				});
				matched = true;
			}
			if (!matched) {
				added.push(entry);
				factions.push({
					details: [
						"added",
						entry,
						"because it was not part of the original values",
					],
					type: "add",
				});
			}
		}
	}

	return {
		actions: factions,
		states: [...state, ...added],
	};
};
