// Volta do checkout recusado: lê o motivo no Mercado Pago e manda a pessoa para os planos com um código simples.
// Não grava nada e não devolve dados do cliente: só o código do motivo.
import { destinoDoServidor, buscarPagamento } from '../../servidor/mercadopago.js';
import { motivoDaRecusa } from '../../js/pagamento.js';

function redirecione(res, url) {
  res.statusCode = 302;
  res.setHeader('Location', url);
  res.end();
}

export default async function handler(req, res) {
  let destino;
  try {
    destino = destinoDoServidor(process.env);
  } catch {
    return redirecione(res, '/planos?pagamento=recusado');
  }
  const planos = `${destino.siteUrl}/planos?pagamento=recusado`;
  const id = String(req.query?.payment_id || req.query?.collection_id || '');
  if (!/^\d{1,20}$/.test(id) || !process.env.MP_ACCESS_TOKEN) return redirecione(res, planos);
  try {
    const pagamento = await buscarPagamento(id, process.env.MP_ACCESS_TOKEN);
    return redirecione(res, `${planos}&motivo=${motivoDaRecusa(pagamento.status_detail)}`);
  } catch (err) {
    console.error('retorno recusado: falha', err?.message);
    return redirecione(res, planos);
  }
}
