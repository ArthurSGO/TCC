import { test } from "node:test";
import assert from "node:assert/strict";
import { ehConflitoDeTransacao } from "../src/utils/conflitoTransacao.js";

test("reconhece colisão de transação nos formatos do Prisma 6 e do Prisma 7", () => {
  assert.equal(ehConflitoDeTransacao({ code: "P2034" }), true);
  assert.equal(ehConflitoDeTransacao({ code: "P2010", meta: { code: "40001" } }), true);
  assert.equal(ehConflitoDeTransacao({ code: "P2010", meta: { code: "40P01" } }), true);
  assert.equal(
    ehConflitoDeTransacao({
      code: "P2010",
      meta: { driverAdapterError: { cause: { originalCode: "40001" } } },
    }),
    true,
  );
  assert.equal(
    ehConflitoDeTransacao({
      code: "P2010",
      meta: { driverAdapterError: { cause: { kind: "TransactionWriteConflict" } } },
    }),
    true,
  );
  assert.equal(ehConflitoDeTransacao({ code: "P2010", meta: { code: "23505" } }), false);
  assert.equal(ehConflitoDeTransacao({ code: "P2002" }), false);
  assert.equal(ehConflitoDeTransacao(new Error("qualquer")), false);
  assert.equal(ehConflitoDeTransacao(undefined), false);
});
