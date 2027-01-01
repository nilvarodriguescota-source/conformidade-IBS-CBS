import { test } from "node:test";
import assert from "node:assert/strict";
import { ferramentaLiberada } from "../site/servicos/acesso.js";

const agora = new Date("2027-01-10T12:00:00Z");

test("ferramenta à parte só abre para quem tem acesso vigente a ela", () => {
  assert.equal(ferramentaLiberada([], "precificacao", agora), false);
  assert.equal(ferramentaLiberada([{ ferramenta: "precificacao", fimPeriodo: null }], "precificacao", agora), true);
  assert.equal(ferramentaLiberada([{ ferramenta: "precificacao", fimPeriodo: "2027-02-01T00:00:00Z" }], "precificacao", agora), true);
  // vencida
  assert.equal(ferramentaLiberada([{ ferramenta: "precificacao", fimPeriodo: "2027-01-09T00:00:00Z" }], "precificacao", agora), false);
  // uma ferramenta não libera a outra
  assert.equal(ferramentaLiberada([{ ferramenta: "diagnostico", fimPeriodo: null }], "precificacao", agora), false);
});
