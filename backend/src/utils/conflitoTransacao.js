/**
 * Reconhece o erro de uma transação Serializable que colidiu com outra (PostgreSQL 40001) ou caiu
 * num deadlock (40P01). Quem recebe esse erro pode repetir a operação. O Prisma informa isso de
 * formas diferentes: P2034 nas operações dos models e P2010 nas consultas SQL, com o código do
 * PostgreSQL em meta.code ou, com o adaptador do driver pg (Prisma 7), em meta.driverAdapterError.
 */

const CODIGOS = new Set(["40001", "40P01"]);

export function ehConflitoDeTransacao(error) {
  if (error?.code === "P2034") return true;
  if (error?.code !== "P2010") return false;
  const causa = error.meta?.driverAdapterError?.cause;
  return (
    CODIGOS.has(error.meta?.code) ||
    CODIGOS.has(causa?.originalCode) ||
    causa?.kind === "TransactionWriteConflict"
  );
}
