import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {makeFunkSyncProposal} from "../docs/fb21-funk-sync-proposal.mjs";
const expected = JSON.parse(readFileSync(new URL("../tests/fixtures/funk-sync.synthetic.json",import.meta.url),"utf8"));
test("matches Construct synthetic fixture exactly",()=>assert.deepEqual(makeFunkSyncProposal("funk-sync-fixture-001",100,104,15),expected));
test("handles opposite channel order and equal frequencies",()=>{
  assert.equal(makeFunkSyncProposal("reverse",104,100,15).parameters.offsetHz,4);
  assert.equal(makeFunkSyncProposal("equal",100,100,15).parameters.offsetHz,0);
});
test("rejects invalid requests",()=>{
  for (const args of [["../bad",100,104,15],["bad",0,104,15],["bad",100,150,15],["bad",100,104,31],["bad",100,"104",15],["bad",100.5,104,15]]) assert.throws(()=>makeFunkSyncProposal(...args),RangeError);
});
