import { expect, test } from "bun:test";
import { expandMatrix } from "./matrix.ts";

type StateEntry = Record<string, string | undefined>;

const sortedKeys = (rec: StateEntry) =>
	Object.keys(rec)
		.toSorted((a, b) => a.localeCompare(b))
		.map((key) => `${rec[key]}`)
		.join("/");

const byKey = (a: StateEntry, b: StateEntry) =>
	sortedKeys(a).localeCompare(sortedKeys(b));

test("the github example", () => {
	const { states } = expandMatrix({
		entries: {
			animal: ["cat", "dog"],
			fruit: ["apple", "pear"],
		},
		include: [
			{ color: "green" },
			{ animal: "cat", color: "pink" },
			{ fruit: "apple", shape: "circle" },
			{ fruit: "banana" },
			{ animal: "cat", fruit: "banana" },
		],
	});

	expect(states.toSorted(byKey)).toEqual(
		[
			{ animal: "cat", color: "pink", fruit: "apple", shape: "circle" },
			{ animal: "cat", color: "pink", fruit: "pear" },
			{ animal: "dog", color: "green", fruit: "apple", shape: "circle" },
			{ animal: "dog", color: "green", fruit: "pear" },
			{ fruit: "banana" },
			{ animal: "cat", fruit: "banana" },
		].toSorted(byKey),
	);
});

test("that overrides work", () => {
	const { states } = expandMatrix({
		entries: {
			os: ["macos-15", "macos-15-intel", "macos-26", "xcode-27"],
		},
		include: [
			{ "might-crash": "yes", os: "macos-15" },
			{ "might-crash": "no" },
		],
	});

	expect(states.toSorted(byKey)).toEqual(
		[
			{ "might-crash": "no", os: "macos-15" },
			{ "might-crash": "no", os: "macos-15-intel" },
			{ "might-crash": "no", os: "macos-26" },
			{ "might-crash": "no", os: "xcode-27" },
		].toSorted(byKey),
	);
});

test("an include entry never extends a combination added by another include (#102)", () => {
	const { states } = expandMatrix({
		entries: {
			arch: ["x86", "x64", "arm", "arm64"],
			os: ["win", "android"],
		},
		exclude: [
			{ arch: "arm", os: "win" },
			{ arch: "x86", os: "android" },
		],
		include: [
			{ arch: "universal", os: "android" },
			{ framework: "net11.0-android", os: "android" },
			{ framework: "net11.0-windows10.0.19041.0", os: "win" },
		],
	});

	expect(states.toSorted(byKey)).toEqual(
		[
			{ arch: "x86", framework: "net11.0-windows10.0.19041.0", os: "win" },
			{ arch: "x64", framework: "net11.0-windows10.0.19041.0", os: "win" },
			{ arch: "arm64", framework: "net11.0-windows10.0.19041.0", os: "win" },
			{ arch: "x64", framework: "net11.0-android", os: "android" },
			{ arch: "arm", framework: "net11.0-android", os: "android" },
			{ arch: "arm64", framework: "net11.0-android", os: "android" },
			{ arch: "universal", os: "android" },
		].toSorted(byKey),
	);
});
