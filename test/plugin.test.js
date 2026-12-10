const test = require("node:test");
const assert = require("node:assert");
const fs = require("node:fs");
const { stripVTControlCharacters } = require("node:util");

async function getLogs(t, input) {
	let logs = [];
	t.mock.method(console, "log", (...args) => logs.push(stripVTControlCharacters(args.join(" "))));

	let { default: Eleventy } = await import("@11ty/eleventy");
	let elev = new Eleventy(input, "test/_site", {
		quietMode: true,
		configPath: "test/stubs/eleventy.config.cjs",
	});
	await elev.toJSON();

	return logs;
}

test("Passes the Eleventy version check", async (t) => {
	let logs = await getLogs(t, "test/stubs/plugin-land/");
	assert.ok(logs.some(line => line.includes("This plugin will help you migrate from 2.0 to 3.0.")));
	assert.ok(!logs.some(line => line.includes("Plugin Compatibility Error")));
});

test("Lists .html output missing a generator meta tag", async (t) => {
	let logs = await getLogs(t, "test/stubs/meta-generator/");
	let notice = logs.find(line => line.includes("NOTICE") && line.includes("<meta name=\"generator\""));
	assert.ok(notice);
	assert.ok(notice.includes("(×1)"));
	assert.ok(notice.includes("without-generator.html"));
	assert.ok(!notice.includes("with-generator.html"));
});

test("Ignores removed template formats in node_modules", async (t) => {
	// node_modules is gitignored, so create it here.
	let dir = "test/stubs/plugin-land/node_modules/hamljs/";
	fs.mkdirSync(dir, { recursive: true });
	fs.writeFileSync(`${dir}test.haml`, "%p Hello\n");
	t.after(() => fs.rmSync("test/stubs/plugin-land/node_modules", { recursive: true, force: true }));

	let logs = await getLogs(t, "test/stubs/plugin-land/");
	assert.ok(!logs.some(line => line.includes("ERROR")));
	assert.ok(logs.some(line => line.includes("No {pug,ejs,haml,mustache,handlebars} templates were found")));
});

test("Errors on removed template formats without a plugin", async (t) => {
	let logs = await getLogs(t, "test/stubs/plugin-land-haml/");
	assert.ok(logs.some(line => line.includes("ERROR") && line.includes("Found 1 haml file in your project")));
});
