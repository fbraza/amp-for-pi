// The rail's Pi mark: Amp home while its plugin is on, else what the Pi opens on.

import assert from "node:assert/strict";
import { test } from "node:test";
import { AmpHomeApp } from "../../amp-home/contract.ts";
import { AMP_HOME_APP, homeApp } from "../rail/home-app.ts";

test("the Pi mark opens Amp home while its app is registered", () => {
	assert.equal(homeApp({ byId: new Map([[AMP_HOME_APP, {}]]) }), AMP_HOME_APP);
});

test("the Pi mark opens what the Pi opens on without Amp home", () => {
	assert.equal(homeApp({ byId: new Map([["pi.home.app", {}]]) }), undefined);
	assert.equal(homeApp(undefined), undefined);
});

test("the id is Amp home's own", () => {
	assert.equal(AMP_HOME_APP, AmpHomeApp);
});
