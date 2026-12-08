// Painel administrativo. Acesso protegido pelo router (exige sessão de administrador).
// Todas as gravações vão ao Supabase; o banco também confere se quem grava é administrador.
import { SITE } from './config.js';
import { icon as ico } from './visual.js';
import { store } from './store.js';
import { go, currentLocation } from './nav.js';
import { escapeHtml as e, formatDate, formatCount, slugify, formatPhone } from './utils.js';
import { toast, confirmDialog, emptyState, pagination } from './ui.js';
import { PLANS } from './config.js';
import { supplierFormHtml, checkSupplierForm, readImages, LIMITS } from './forms.js';
import { sb, api } from './api.js';
import { parseCsv, planImport, applyImport } from './import.js';
import { paginate, normalize, temSubcategoria, subcategoriasDoFornecedor } from './search.js';
import { readLocalBackup, parseBackup, importBackup } from './backup.js';
import { motivoSemAtivacao, ativarNesteAparelho, estadoPush, mudaAparelho, enviaTeste, escutaSePermitido, suportaPush } from './push.js';

const catName = (slug) => store.categories.get(String(slug))?.name || slug;
const regName = (slug) => store.regions.get(String(slug))?.name || slug;
const STATUS_LABEL = { pending: 'Pendente', approved: 'Aprovado', rejected: 'Rejeitado' };
const USER_TYPES = ['comprador', 'fornecedor', 'moderador'];

// Executa uma ação que grava no banco: mostra sucesso ou o motivo da falha.
async function attempt(action, okMessage) {
  try {
    await action();
    if (okMessage) toast(okMessage);
    return true;
  } catch (err) {
    toast(err.message || 'Não foi possível concluir. Tente de novo.', 'error');
    return false;
  }
}

// Ação com resposta imediata: a tela já mostra a mudança (a cópia local foi alterada antes da gravação)
// e a gravação roda em segundo plano. Se falhar, o store desfaz a mudança e a tela volta ao valor anterior.
function instant(gravacao, rerender, okMessage) {
  gravacao.then(
    () => { if (okMessage) toast(okMessage); rerender(); },
    (err) => { toast(err.message || 'Não foi possível concluir. Tente de novo.', 'error'); rerender(); },
  );
}

// Mensagens não lidas do formulário de contato: o número aparece no menu do painel.
// Fica guardado entre as telas e é conferido de novo no máximo uma vez por minuto.
let naoLidas = null;
let naoLidasEm = 0;
const rotuloMensagens = () => `Mensagens${naoLidas ? ` (${naoLidas})` : ''}`;
function mostraNaoLidas(total) {
  naoLidas = total;
  naoLidasEm = Date.now();
  document.querySelectorAll('[data-contador-mensagens]').forEach((el) => (el.textContent = rotuloMensagens()));
}
function confereNaoLidas() {
  if (Date.now() - naoLidasEm < 60000) return;
  naoLidasEm = Date.now();
  api.countUnreadMessages().then(mostraNaoLidas).catch(() => {});
}

// Casca comum do painel: barra lateral + conteúdo.
export function adminLayout(active, title, body) {
  confereNaoLidas();
  const link = (href, key, label, icone) => `<a class="${active === key ? 'is-active' : ''}" href="${href}">${ico(icone, 18)}<span>${label}</span></a>`;
  const pending = store.suppliers.list({ status: 'pending' }).length;
  return {
    title: `${title} | Painel | ${SITE.shortName}`,
    description: 'Painel administrativo.',
    html: `
    <div class="admin-shell">
      <aside class="admin-side" aria-label="Painel">
        <span class="admin-brand">Painel<small>Fornecedores SP</small></span>
        <span class="admin-group">Operação</span>
        ${link('/admin', 'dashboard', 'Visão geral', 'chart')}
        ${link('/admin/pendentes', 'pending', `Pendentes${pending ? ` (${pending})` : ''}`, 'clock')}
        ${link('/admin/fornecedores', 'suppliers', 'Fornecedores', 'store')}
        ${link('/admin/novo', 'new', 'Adicionar fornecedor', 'spark')}
        <a class="${active === 'messages' ? 'is-active' : ''}" href="/admin/mensagens">${ico('mail', 18)}<span data-contador-mensagens>${rotuloMensagens()}</span></a>
        <span class="admin-group">Catálogo</span>
        ${link('/admin/categorias', 'categories', 'Categorias', 'grid')}
        ${link('/admin/regioes', 'regions', 'Bairros e cidades', 'map')}
        <span class="admin-group">Financeiro e acesso</span>
        ${link('/admin/pagamentos', 'payments', 'Pagamentos', 'wallet')}
        ${link('/admin/testes', 'tests', 'Contas de teste', 'spark')}
        ${link('/admin/notificacoes', 'notifications', 'Notificações', 'bell')}
        ${link('/admin/usuarios', 'users', 'Usuários', 'users')}
        ${link('/admin/migracao', 'backup', 'Backup e migração', 'tag')}
        <a class="admin-exit" href="/sair">${ico('logout', 18)}<span>Sair</span></a>
      </aside>      </aside>
      <section class="admin-main">
        <p class="eyebrow">Painel administrativo</p>
        <h1>${e(title)}</h1>
        ${body}
      </section>
    </div>`,
  };
}

// ---------- Visão geral ----------
export function adminDashboard() {
  const all = store.suppliers.list();
  const approved = all.filter((s) => s.status === 'approved');
  const pending = all.filter((s) => s.status === 'pending');
  const recent = [...all].sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt))).slice(0, 6);
  const viewsByCat = {};
  for (const s of approved) viewsByCat[s.category] = (viewsByCat[s.category] || 0) + (s.views || 0);
  const topCats = Object.entries(viewsByCat).sort((a, b) => b[1] - a[1]).slice(0, 5);
  const stat = (label, value) => `<div class="stat card"><span class="muted small">${label}</span><strong>${formatCount(value)}</strong></div>`;
  return adminLayout('dashboard', 'Visão geral', `
    <div class="stats">
      ${stat('Total de fornecedores', all.length)}
      ${stat('Total de categorias', store.categories.list().length)}
      ${stat('Cadastros pendentes', pending.length)}
      ${stat('Fornecedores aprovados', approved.length)}
    </div>
    <section class="card" data-visitas-home>
      <h2>Visitas à página inicial</h2>
      <p class="muted small">Cada carregamento da página inicial (/). Conta todos os acessos, sem identificar pessoas.</p>
      <div class="stats">
        <div class="stat card"><span class="muted small">Hoje</span><strong data-visitas="hoje">…</strong></div>
        <div class="stat card"><span class="muted small">Últimos 7 dias</span><strong data-visitas="sete_dias">…</strong></div>
        <div class="stat card"><span class="muted small">Últimos 30 dias</span><strong data-visitas="trinta_dias">…</strong></div>
      </div>
      <div data-visitas="dias"><p class="muted small">Carregando…</p></div>
    </section>
    <div class="admin-cols">
      <section class="card">
        <h2>Cadastros recentes</h2>
        ${recent.length ? `<ul class="plain-list">${recent.map((s) => `<li><a href="/admin/fornecedores?busca=${encodeURIComponent(s.name)}">${e(s.name)}</a> <span class="muted small">· ${e(STATUS_LABEL[s.status])} · ${formatDate(s.createdAt)}</span></li>`).join('')}</ul>`
          : '<p class="muted">Nenhum cadastro ainda.</p>'}
      </section>
      <section class="card">
        <h2>Categorias com mais visualizações</h2>
        <p class="muted small">Soma das visualizações dos fornecedores aprovados de cada categoria.</p>
        ${topCats.length ? `<ol class="plain-list">${topCats.map(([slug, n]) => `<li>${e(catName(slug))} <span class="muted small">· ${formatCount(n)}</span></li>`).join('')}</ol>`
          : '<p class="muted">Sem dados ainda.</p>'}
      </section>
    </div>`);
}

// Preenche o resumo de visitas da página inicial, que vem do banco depois que a tela aparece.
export function mountAdminDashboard(root) {
  const area = root.querySelector('[data-visitas-home]');
  if (!area) return;
  const preenche = (resumo) => {
    for (const chave of ['hoje', 'sete_dias', 'trinta_dias']) {
      const el = area.querySelector(`[data-visitas="${chave}"]`);
      if (el) el.textContent = formatCount(resumo?.[chave] || 0);
    }
    const lista = area.querySelector('[data-visitas="dias"]');
    const dias = resumo?.dias || [];
    if (lista) {
      lista.innerHTML = dias.length
        ? `<table class="table"><thead><tr><th>Dia</th><th>Visitas</th></tr></thead><tbody>${dias.map((d) => {
            const [ano, mes, dia] = String(d.dia).split('-');
            return `<tr><td>${e(dia)}/${e(mes)}/${e(ano)}</td><td>${formatCount(d.total)}</td></tr>`;
          }).join('')}</tbody></table>`
        : '<p class="muted">Nenhuma visita registrada nos últimos 30 dias.</p>';
    }
  };
  api.visitasHomeResumo()
    .then(preenche)
    .catch(() => {
      const lista = area.querySelector('[data-visitas="dias"]');
      if (lista) lista.innerHTML = '<p class="muted">Não foi possível carregar as visitas agora. Atualize a página.</p>';
    });
}

// ---------- Lista de fornecedores (também usada para "Pendentes") ----------
export function adminSuppliers(query, { preset = '' } = {}) {
  const status = preset || query.get('status') || 'all';
  const search = (query.get('busca') || '').toLowerCase();
  const categoria = query.get('categoria') || '';
  let list = store.suppliers.list();
  if (status !== 'all') list = list.filter((s) => s.status === status);
  if (categoria) list = list.filter((s) => s.category === categoria);
  if (search) list = list.filter((s) => `${s.name} ${s.email || ''} ${s.responsible || ''}`.toLowerCase().includes(search));
  list.sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
  // 50 fornecedores por página
  const p = paginate(list, Number(query.get('pagina')) || 1, 50);
  const base = preset ? '/admin/pendentes' : '/admin/fornecedores';
  const makeHref = (n) => {
    const q = new URLSearchParams();
    if (!preset && status !== 'all') q.set('status', status);
    if (!preset && categoria) q.set('categoria', categoria);
    if (search) q.set('busca', search);
    q.set('pagina', n);
    return `${base}?${q.toString()}`;
  };
  const tabs = [['all', 'Todos'], ['pending', 'Pendentes'], ['approved', 'Aprovados'], ['rejected', 'Rejeitados']];
  const active = preset || 'all';
  const key = preset ? 'pending' : 'suppliers';
  const categoriasFiltro = store.categories.list().filter((c) => c.status !== 'inactive' || c.slug === categoria);

  return adminLayout(key, preset ? 'Pendentes de aprovação' : 'Fornecedores', `
    ${preset ? '' : `<div class="tabs" role="tablist">${tabs.map(([v, l]) =>
      `<a role="tab" class="tab ${status === v ? 'is-active' : ''}" href="/admin/fornecedores?status=${v}">${l}</a>`).join('')}</div>`}
    ${preset ? '' : importPanelHtml()}
    <form class="toolbar" data-admin-search>
      <select name="categoria" aria-label="Filtrar por categoria" style="max-width:220px">
        <option value="">Todas as categorias</option>
        ${categoriasFiltro.map((c) => `<option value="${e(c.slug)}" ${c.slug === categoria ? 'selected' : ''}>${e(c.name)}</option>`).join('')}
      </select>
      <input type="search" name="busca" value="${e(search)}" placeholder="Buscar por nome, e-mail ou responsável">
      <button class="btn btn-secondary" type="submit">Buscar</button>
    </form>
    ${list.length ? `
    ${bulkBarHtml()}
    <div class="table-wrap">
      <table class="table">
        <thead><tr><th><span class="sr-only">Selecionar</span></th><th>Empresa</th><th>Categoria</th><th>Bairro</th><th>Status</th><th>Verificado</th><th>Subcategoria</th><th>Ações</th></tr></thead>
        <tbody>
        ${p.items.map((s) => `
          <tr data-row="${e(s.id)}">
            <td><input type="checkbox" data-select="${e(s.id)}" aria-label="Selecionar ${e(s.name)}"></td>
            <td><strong>${e(s.name)}</strong><div class="muted small">${e(s.email || '')}${s.isDemo ? ' · demo' : ''}</div></td>
            <td>${e(catName(s.category))}</td>
            <td>${e(regName(s.bairro) || s.bairro)}</td>
            <td><span class="badge badge-${s.status}">${STATUS_LABEL[s.status] || s.status}</span></td>
            <td><label class="switch"><input type="checkbox" data-flag="verified" data-id="${e(s.id)}" ${s.verified ? 'checked' : ''}><span class="sr-only">Verificado</span></label></td>
            <td class="muted small">${e(s.subcategory || '—')}</td>
            <td class="row-actions">
              ${s.status !== 'approved' ? `<button class="btn btn-sm btn-primary" data-status="approved" data-id="${e(s.id)}">Aprovar</button>` : ''}
              ${s.status !== 'rejected' ? `<button class="btn btn-sm btn-ghost" data-status="rejected" data-id="${e(s.id)}">Rejeitar</button>` : ''}
              <a class="btn btn-sm btn-secondary" href="/admin/fornecedor/${e(s.id)}/editar">Editar</a>
              ${s.status === 'approved' ? `<a class="btn btn-sm btn-ghost" href="/fornecedor/${e(s.slug)}">Ver</a>` : ''}
              <select class="row-cat" style="max-width:170px" data-row-cat="${e(s.id)}" aria-label="Categoria de ${e(s.name)}">${categoryOptionsFor(s.category)}</select>
              <button class="btn btn-sm btn-danger" data-delete="${e(s.id)}">Excluir</button>
            </td>
          </tr>`).join('')}
        </tbody>
      </table>
    </div>
    <p class="muted small">Mostrando ${formatCount(p.items.length ? (p.page - 1) * p.pageSize + 1 : 0)}–${formatCount((p.page - 1) * p.pageSize + p.items.length)} de ${formatCount(p.total)} fornecedores.</p>
    ${pagination(p, makeHref)}` : emptyState('Nada aqui', preset ? 'Nenhum cadastro pendente no momento.' : 'Nenhum fornecedor encontrado para este filtro.')}
    <span hidden data-active="${active}"></span>`);
}

// Opções do seletor de categoria de cada linha (ativas, mais a atual do fornecedor).
function categoryOptionsFor(current) {
  const cats = store.categories.list().filter((c) => c.status !== 'inactive' || c.slug === current);
  return cats.map((c) => `<option value="${e(c.slug)}" ${c.slug === current ? 'selected' : ''}>${e(c.name)}</option>`).join('');
}

// Barra para mudar a categoria de vários fornecedores de uma vez.
function bulkBarHtml() {
  const cats = store.categories.list().filter((c) => c.status !== 'inactive');
  return `
    <div class="bulk-bar card">
      <label class="check"><input type="checkbox" data-select-all> Selecionar todos exibidos</label>
      <select data-bulk-category aria-label="Categoria de destino">
        <option value="">Mover selecionados para...</option>
        ${cats.map((c) => `<option value="${e(c.slug)}">${e(c.name)}</option>`).join('')}
      </select>
      <button class="btn btn-secondary btn-sm" type="button" data-bulk-apply>Aplicar categoria</button>
      <select data-bulk-sub aria-label="Subcategoria para adicionar">
        <option value="">Adicionar subcategoria...</option>
        ${cats.filter((c) => (c.subcategories || []).length).map((c) => `<optgroup label="${e(c.name)}">${c.subcategories.map((n) => `<option value="${e(c.slug)}||${e(n)}">${e(n)}</option>`).join('')}</optgroup>`).join('')}
      </select>
      <button class="btn btn-secondary btn-sm" type="button" data-bulk-sub-apply>Aplicar subcategoria</button>
      <button class="btn btn-danger btn-sm" type="button" data-bulk-delete>Excluir selecionados</button>
      <span class="muted small" data-bulk-count>0 selecionados</span>
    </div>`;
}

function importPanelHtml() {
  return `
    <details class="import-box card" open>
      <summary><strong>Importar planilha (CSV)</strong></summary>
      <p class="muted small">Colunas: <code>instagram; segmento; whatsapp; link_whatsapp; links_bio_e_sites</code>. Separador <code>;</code> ou <code>,</code>. Contas do Instagram já cadastradas não são duplicadas, então você pode importar de novo sem repetir.</p>
      <input type="file" accept=".csv,text/csv" data-import-file>
      <div data-import-preview></div>
    </details>`;
}

function importSummaryHtml(plan) {
  const c = plan.counts;
  const cats = Object.entries(c.porCategoria).map(([k, v]) => `<li>${e(k)}: ${formatCount(v)}</li>`).join('');
  return `
    <div class="import-summary">
      <p><strong>${formatCount(plan.records.length)}</strong> fornecedores prontos para importar de ${formatCount(c.lidas)} linhas.
        ${c.duplicadas ? `${formatCount(c.duplicadas)} duplicadas ignoradas.` : ''}</p>
      <p class="small muted">Com Instagram: ${formatCount(c.comInstagram)} · WhatsApp (número): ${formatCount(c.comWhatsapp)} · Link de WhatsApp: ${formatCount(c.comLinkWhatsapp)} · Site ou bio: ${formatCount(c.comSite)} · Sem contato: ${formatCount(c.semContato)}</p>
      <ul class="small">${cats}</ul>
      <label class="small" style="display:flex;gap:.5rem;align-items:center;margin:.75rem 0">
        <input type="checkbox" data-import-pending checked>
        Importar como pendente (eu reviso, edito e aprovo depois)
      </label>
      <button class="btn btn-primary" type="button" data-import-run ${plan.records.length ? '' : 'disabled'}>Importar ${formatCount(plan.records.length)} fornecedores</button>
    </div>`;
}

export function mountAdminSuppliers(root, rerender) {
  let pendingPlan = null;
  const updateCount = () => {
    const n = root.querySelectorAll('[data-select]:checked').length;
    const label = root.querySelector('[data-bulk-count]');
    if (label) label.textContent = `${n} selecionado${n === 1 ? '' : 's'}`;
  };

  root.addEventListener('change', async (ev) => {
    const t = ev.target;
    if (t.matches('[data-row-cat]')) {
      const s = store.suppliers.get(t.dataset.rowCat);
      if (s) {
        instant(store.suppliers.setCategory(s.id, t.value), rerender, `Categoria de "${s.name}" atualizada.`);
        rerender();
      }
    } else if (t.matches('[data-select-all]')) {
      root.querySelectorAll('[data-select]').forEach((c) => (c.checked = t.checked));
      updateCount();
    } else if (t.matches('[data-select]')) {
      updateCount();
    } else if (t.matches('[data-flag]')) {
      instant(
        store.suppliers.setFlag(t.dataset.id, t.dataset.flag, t.checked),
        rerender,
        t.dataset.flag === 'verified' ? 'Selo de verificado atualizado.' : 'Destaque atualizado.',
      );
    } else if (t.closest('[data-import-file]')) {
      const f = t.files?.[0];
      const preview = root.querySelector('[data-import-preview]');
      if (!f) return;
      const rows = parseCsv(await f.text());
      if (!rows.length) {
        pendingPlan = null;
        preview.innerHTML = '<p class="muted small">Nenhuma linha encontrada. Confira o arquivo e o cabeçalho.</p>';
        return;
      }
      pendingPlan = planImport(rows, store.suppliers.list());
      preview.innerHTML = importSummaryHtml(pendingPlan);
    }
  });

  root.addEventListener('click', async (ev) => {
    if (ev.target.closest('[data-bulk-delete]')) {
      const ids = [...root.querySelectorAll('[data-select]:checked')].map((c) => c.dataset.select);
      if (!ids.length) return toast('Marque pelo menos um fornecedor.', 'error');
      const ok = await confirmDialog({
        title: 'Excluir fornecedores selecionados?',
        text: `${ids.length} fornecedor(es) serão removidos permanentemente do site. Esta ação não pode ser desfeita.`,
        confirmLabel: 'Excluir',
        danger: true,
      });
      if (!ok) return;
      // Os cartões saem da lista na hora; se o banco recusar, a tela volta ao normal.
      const gravacao = Promise.all(ids.map((id) => store.suppliers.remove(id)));
      rerender();
      const deu = await attempt(() => gravacao, `${ids.length} fornecedor(es) excluídos.`);
      if (deu) {
        publicarPaginas();
        avisarOutrasAbas();
      }
      return;
    }

    if (ev.target.closest('[data-bulk-apply]')) {
      const slug = root.querySelector('[data-bulk-category]').value;
      const ids = [...root.querySelectorAll('[data-select]:checked')].map((c) => c.dataset.select);
      if (!slug) return toast('Escolha a categoria de destino.', 'error');
      if (!ids.length) return toast('Marque pelo menos um fornecedor.', 'error');
      const ok = await confirmDialog({
        title: 'Mudar categoria?',
        text: `${ids.length} fornecedor(es) serão movidos para "${catName(slug)}".`,
        confirmLabel: 'Mudar',
      });
      if (!ok) return;
      await attempt(async () => {
        for (const id of ids) {
          const s = store.suppliers.get(id);
          if (s) await store.suppliers.save({ ...s, category: slug }, { asAdmin: true });
        }
      }, `${ids.length} fornecedor(es) movidos.`);
      return rerender();
    }

    if (ev.target.closest('[data-bulk-sub-apply]')) {
      const valor = root.querySelector('[data-bulk-sub]').value;
      const ids = [...root.querySelectorAll('[data-select]:checked')].map((c) => c.dataset.select);
      if (!valor) return toast('Escolha a subcategoria.', 'error');
      if (!ids.length) return toast('Marque pelo menos um fornecedor.', 'error');
      const [slug, nome] = valor.split('||');
      // Só entram os selecionados da categoria da subcategoria; os de outras categorias ficam de fora.
      const alvos = ids.map((id) => store.suppliers.get(id)).filter((s) => s && s.category === slug);
      if (!alvos.length) return toast(`Nenhum dos selecionados é da categoria "${catName(slug)}".`, 'error');
      const fora = ids.length - alvos.length;
      const ok = await confirmDialog({
        title: 'Adicionar subcategoria?',
        text: `"${nome}" será adicionada a ${alvos.length} fornecedor(es).${fora ? ` ${fora} selecionado(s) de outras categorias ficam de fora.` : ''} As subcategorias que eles já têm são mantidas.`,
        confirmLabel: 'Adicionar',
      });
      if (!ok) return;
      const gravacoes = alvos.flatMap((s) => {
        const lista = subcategoriasDoFornecedor(s.subcategory);
        if (lista.some((p) => normalize(p) === normalize(nome))) return [];
        return [store.suppliers.setSubcategory(s.id, [...lista, nome].join(', '))];
      });
      const gravacao = Promise.all(gravacoes);
      rerender(); // aparece na hora; a gravação segue em segundo plano
      instant(gravacao, rerender, `"${nome}" adicionada a ${alvos.length} fornecedor(es).`);
      gravacao.then(() => { publicarPaginas(); avisarOutrasAbas(); }).catch(() => {});
      return;
    }

    if (ev.target.closest('[data-import-run]') && pendingPlan) {
      const comoPendente = root.querySelector('[data-import-pending]')?.checked !== false;
      const ok = await confirmDialog({
        title: 'Importar fornecedores?',
        text: comoPendente
          ? `${pendingPlan.records.length} fornecedores serão salvos como pendentes. Nada aparece no site até você aprovar.`
          : `${pendingPlan.records.length} fornecedores serão publicados na listagem.`,
        confirmLabel: 'Importar',
      });
      if (!ok) return;
      const plan = pendingPlan;
      pendingPlan = null;
      let res = null;
      await attempt(async () => { res = await applyImport(store, plan.records, { status: comoPendente ? 'pending' : undefined }); },
        null);
      if (res) toast(`${res.imported} fornecedores importados${comoPendente ? ' como pendentes' : ''}${res.categoriesCreated ? `, ${res.categoriesCreated} categorias criadas` : ''}.`);
      return rerender();
    }

    const st = ev.target.closest('[data-status]');
    if (st) {
      instant(store.suppliers.setStatus(st.dataset.id, st.dataset.status), rerender,
        st.dataset.status === 'approved' ? 'Fornecedor aprovado e publicado.' : 'Cadastro rejeitado.');
      if (st.dataset.status === 'approved') publicarPaginas();
      return rerender();
    }

    const del = ev.target.closest('[data-delete]');
    if (del) {
      const s = store.suppliers.get(del.dataset.delete);
      const ok = await confirmDialog({
        title: 'Excluir fornecedor?',
        text: `"${s?.name}" será removido permanentemente do site.`,
        confirmLabel: 'Excluir',
        danger: true,
      });
      if (ok) {
        // O fornecedor sai da lista na hora; se o banco recusar, a tela volta ao normal.
        const gravacao = store.suppliers.remove(del.dataset.delete);
        rerender();
        const deu = await attempt(() => gravacao, 'Fornecedor excluído.');
        if (deu) {
          publicarPaginas();
          avisarOutrasAbas();
        }
        rerender();
      }
    }
  });

  const buscaForm = root.querySelector('[data-admin-search]');
  const enviaBusca = () => {
    const dados = new FormData(buscaForm);
    const busca = dados.get('busca')?.toString().trim() || '';
    const categoria = dados.get('categoria')?.toString() || '';
    const { path, search } = currentLocation();
    const current = new URLSearchParams(search);
    current.set('busca', busca);
    if (categoria) current.set('categoria', categoria);
    else current.delete('categoria');
    current.delete('pagina');
    go(`${path}?${current.toString()}`);
  };
  buscaForm?.addEventListener('submit', (ev) => {
    ev.preventDefault();
    enviaBusca();
  });
  // Escolher uma categoria já mostra os fornecedores dela, sem precisar clicar em Buscar.
  buscaForm?.querySelector('select[name="categoria"]')?.addEventListener('change', enviaBusca);
}

// ---------- Criar / editar fornecedor ----------
export function adminSupplierForm(id) {
  const existing = id ? store.suppliers.get(id) : null;
  if (id && !existing) return adminLayout('suppliers', 'Fornecedor não encontrado', emptyState('Não encontrado', 'Este fornecedor não existe mais.', '<a class="btn btn-primary" href="/admin/fornecedores">Voltar</a>'));
  return adminLayout(existing ? 'suppliers' : 'new', existing ? `Editar: ${existing.name}` : 'Adicionar fornecedor', `
    <p class="muted">Use para cadastrar fornecedores manualmente ou corrigir dados.</p>
    ${supplierFormHtml(existing || {}, { admin: true })}
    <p class="muted small">Logo e fotos atuais serão mantidos se você não enviar novos arquivos.</p>`);
}

// Avisa as outras abas do painel que a lista de fornecedores mudou (elas atualizam sozinhas).
function avisarOutrasAbas() {
  try {
    const canal = new BroadcastChannel('spf-dados');
    canal.postMessage('fornecedores');
    canal.close();
  } catch {
    // navegador sem BroadcastChannel: a outra aba atualiza ao recarregar
  }
}

// Pede ao site que refaça as páginas públicas (listagens) sem esperar a resposta.
// Não trava a tela: se falhar, o fornecedor continua salvo e aparece nas páginas que leem o banco.
async function publicarPaginas() {
  try {
    const { data } = await sb.auth.getSession();
    const token = data.session?.access_token;
    if (!token) return;
    fetch('/api/publicar', { method: 'POST', headers: { authorization: `Bearer ${token}` } }).catch(() => {});
  } catch {
    // sem ação: a publicação automática não é obrigatória para salvar
  }
}

export function mountAdminSupplierForm(root, id) {
  const form = root.querySelector('#supplier-form');
  if (!form) return;
  form.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const data = checkSupplierForm(form);
    if (!data) return;
    const button = form.querySelector('button[type="submit"]');
    button.disabled = true;
    button.textContent = 'Salvando...';
    try {
      const existing = id ? store.suppliers.get(id) : null;
      const newLogo = await readImages(form.elements.logo.files, { maxBytes: LIMITS.MAX_LOGO_BYTES, max: 1, maxSide: 500 });
      const newPhotos = await readImages(form.elements.photos.files, { maxBytes: LIMITS.MAX_PHOTO_BYTES, max: LIMITS.MAX_PHOTOS, maxSide: 900 });
      const saved = await store.suppliers.save({
        ...(existing || {}),
        ...data,
        id: existing?.id,
        slug: existing ? existing.slug : slugify(data.name),
        logo: newLogo[0] || existing?.logo || '',
        photos: newPhotos.length ? newPhotos : existing?.photos || [],
      }, { asAdmin: true, checkDuplicates: true });
      toast('Fornecedor salvo.');
      publicarPaginas();
      go(saved.status === 'approved' ? `/fornecedor/${saved.slug}` : '/admin/fornecedores');
    } catch (err) {
      toast(err.message || 'Erro ao salvar.', 'error');
      button.disabled = false;
      button.textContent = 'Salvar fornecedor';
    }
  });
}

// ---------- Categorias ----------
// Ordem de exibição no site: sortOrder e, em empate, nome.
const sortedCategories = () => store.categories.list().slice()
  .sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0) || a.name.localeCompare(b.name, 'pt-BR'));

// Grava a ordem dada (lista de slugs). Renumera 1..n e grava só as linhas que mudaram.
async function saveCategoryOrder(slugs, rerender) {
  const byslug = new Map(store.categories.list().map((c) => [c.slug, c]));
  const changes = slugs
    .map((slug, k) => ({ c: byslug.get(slug), order: k + 1 }))
    .filter(({ c, order }) => c && (c.sortOrder ?? 0) !== order);
  if (!changes.length) return;
  // Os valores novos entram na cópia local antes da gravação; a tela muda na hora.
  const gravacoes = changes.map(({ c, order }) => store.categories.setFields(c.slug, { sortOrder: order }));
  rerender();
  instant(Promise.all(gravacoes), rerender, 'Ordem das categorias atualizada.');
}

// Sobe ou desce uma categoria (botões ▲ ▼).
async function moveCategory(slug, delta, rerender) {
  const slugs = sortedCategories().map((c) => c.slug);
  const i = slugs.indexOf(slug);
  const j = i + delta;
  if (i < 0 || j < 0 || j >= slugs.length) return;
  [slugs[i], slugs[j]] = [slugs[j], slugs[i]];
  return saveCategoryOrder(slugs, rerender);
}

export function adminCategories() {
  const cats = sortedCategories();
  return adminLayout('categories', 'Categorias', `
    <section class="card">
      <h2 id="cat-form-title">Nova categoria</h2>
      <form class="form-grid" id="cat-form" novalidate>
        <input type="hidden" name="slug">
        <div class="field"><label for="cat-name">Nome *</label><input id="cat-name" name="name" required><span class="field-error" id="err-name" role="alert"></span></div>
        <div class="field"><label for="cat-icon">Ícone (emoji)</label><input id="cat-icon" name="icon" maxlength="4" value="📦"></div>
        <div class="field field-wide"><label for="cat-desc">Descrição</label><input id="cat-desc" name="description" maxlength="160"></div>
        <div class="field field-wide"><label for="cat-sub">Subcategorias (separadas por vírgula)</label><input id="cat-sub" name="subcategories"></div>
        <div class="field"><label class="check"><input type="checkbox" name="active" checked> Ativa (visível no site)</label></div>
        <div class="form-actions"><button class="btn btn-primary" type="submit">Salvar categoria</button><button class="btn btn-ghost" type="button" id="cat-cancel" hidden>Cancelar edição</button></div>
      </form>
    </section>
    <section class="card" id="subcat-manager">
      <h2>Subcategorias</h2>
      <p class="muted small">Escolha a categoria e adicione, renomeie ou exclua subcategorias. O filtro do site e os fornecedores que usam o nome são atualizados junto.</p>
      <div class="field"><label for="sub-cat">Categoria</label>
        <select id="sub-cat">${cats.map((c) => `<option value="${e(c.slug)}">${e(c.name)}</option>`).join('')}</select></div>
      <div id="sub-lista"></div>
    </section>
    <div class="table-wrap">
      <table class="table">
        <thead><tr><th>Ordem</th><th>Categoria</th><th>Slug</th><th>Fornecedores aprovados</th><th>Situação</th><th>Ações</th></tr></thead>
        <tbody>
          ${cats.map((c, idx) => `
            <tr draggable="true" data-cat-row="${e(c.slug)}" class="cat-row">
              <td class="row-actions">
                <span class="drag-handle" aria-hidden="true" title="Arraste para reordenar">⋮⋮</span>
                <button class="btn btn-sm btn-ghost" data-cat-up="${e(c.slug)}" aria-label="Subir ${e(c.name)}" ${idx === 0 ? 'disabled' : ''}>▲</button>
                <button class="btn btn-sm btn-ghost" data-cat-down="${e(c.slug)}" aria-label="Descer ${e(c.name)}" ${idx === cats.length - 1 ? 'disabled' : ''}>▼</button>
              </td>
              <td>${e(c.icon || '')} <strong>${e(c.name)}</strong><div class="muted small">${e(c.description || '')}</div></td>
              <td><code>${e(c.slug)}</code></td>
              <td>${store.categories.countSuppliers(c.slug)}</td>
              <td><span class="badge ${c.status === 'inactive' ? '' : 'badge-approved'}">${c.status === 'inactive' ? 'Inativa' : 'Ativa'}</span></td>
              <td class="row-actions">
                <button class="btn btn-sm btn-secondary" data-cat-edit="${e(c.slug)}">Editar</button>
                <button class="btn btn-sm btn-ghost" data-cat-toggle="${e(c.slug)}">${c.status === 'inactive' ? 'Ativar' : 'Desativar'}</button>
                <button class="btn btn-sm btn-danger" data-cat-del="${e(c.slug)}">Excluir</button>
              </td>
            </tr>`).join('')}
        </tbody>
      </table>
    </div>`);
}

// ---------- Subcategorias (dentro da página de categorias) ----------
function nomeDeSubcategoriaValido(nome, lista, ignorar = -1) {
  const limpo = String(nome || '').trim().replace(/\s+/g, ' ');
  if (!limpo) return { erro: 'Digite um nome.' };
  if (limpo.includes(',')) return { erro: 'Use um nome sem vírgula.' };
  if (limpo.length > 60) return { erro: 'Use no máximo 60 caracteres.' };
  if (lista.some((n, i) => i !== ignorar && normalize(n) === normalize(limpo))) return { erro: 'Já existe uma subcategoria com esse nome.' };
  return { nome: limpo };
}

function desenhaSubcategorias(root) {
  const sel = root.querySelector('#sub-cat');
  const area = root.querySelector('#sub-lista');
  if (!sel || !area) return;
  const cat = store.categories.list().find((c) => c.slug === sel.value);
  const nomes = cat?.subcategories || [];
  area.innerHTML = `
    <div class="subcat-manager-list">
      ${nomes.length ? nomes.map((n, i) => `
        <div class="subcat-row">
          <input value="${e(n)}" data-sub-nome="${i}" aria-label="Nome da subcategoria ${e(n)}">
          <button class="btn btn-sm btn-secondary" type="button" data-sub-salvar="${i}">Salvar nome</button>
          <button class="btn btn-sm btn-danger" type="button" data-sub-excluir="${i}">Excluir</button>
        </div>`).join('') : '<p class="muted small">Esta categoria ainda não tem subcategorias.</p>'}
      <form class="subcat-row" data-sub-nova>
        <input name="nova" placeholder="Nova subcategoria (ex.: Conjuntos)" maxlength="60" aria-label="Nova subcategoria">
        <button class="btn btn-sm btn-primary" type="submit">Adicionar</button>
      </form>
    </div>`;
}

// Grava a lista da categoria e, se houve renomear ou excluir, troca o nome nos fornecedores que o usam.
function gravaSubcategorias(rerender, slug, novaLista, antiga, novoNome, msg) {
  const gravacoes = [store.categories.setFields(slug, { subcategories: novaLista })];
  if (antiga) {
    const afetados = store.suppliers.list().filter((s) => s.category === slug && temSubcategoria(s, antiga));
    for (const s of afetados) {
      const trocadas = subcategoriasDoFornecedor(s.subcategory)
        .map((p) => (normalize(p) === normalize(antiga) ? novoNome : p))
        .filter(Boolean);
      const texto = trocadas.filter((p, i) => trocadas.findIndex((q) => normalize(q) === normalize(p)) === i).join(', ');
      gravacoes.push(store.suppliers.setSubcategory(s.id, texto));
    }
  }
  rerender(); // a mudança aparece na hora; a gravação segue em segundo plano
  instant(Promise.all(gravacoes), rerender, msg);
}

function bindSubcategorias(root, rerender) {
  const box = root.querySelector('#subcat-manager');
  if (!box) return;
  desenhaSubcategorias(root);
  box.querySelector('#sub-cat')?.addEventListener('change', () => desenhaSubcategorias(root));

  box.addEventListener('submit', (ev) => {
    const form = ev.target.closest('[data-sub-nova]');
    if (!form) return;
    ev.preventDefault();
    const slug = box.querySelector('#sub-cat').value;
    const lista = store.categories.list().find((c) => c.slug === slug)?.subcategories || [];
    const r = nomeDeSubcategoriaValido(form.elements.nova.value, lista);
    if (r.erro) return toast(r.erro, 'error');
    gravaSubcategorias(rerender, slug, [...lista, r.nome], null, null, 'Subcategoria adicionada.');
  });

  box.addEventListener('click', async (ev) => {
    const salvar = ev.target.closest('[data-sub-salvar]');
    const excluir = ev.target.closest('[data-sub-excluir]');
    if (!salvar && !excluir) return;
    const slug = box.querySelector('#sub-cat').value;
    const lista = store.categories.list().find((c) => c.slug === slug)?.subcategories || [];
    if (salvar) {
      const i = Number(salvar.dataset.subSalvar);
      const r = nomeDeSubcategoriaValido(box.querySelector(`[data-sub-nome="${i}"]`).value, lista, i);
      if (r.erro) return toast(r.erro, 'error');
      if (r.nome === lista[i]) return toast('Nenhuma mudança para salvar.');
      const nova = lista.map((n, j) => (j === i ? r.nome : n));
      return gravaSubcategorias(rerender, slug, nova, lista[i], r.nome, 'Nome da subcategoria atualizado.');
    }
    const i = Number(excluir.dataset.subExcluir);
    const ok = await confirmDialog({
      title: 'Excluir subcategoria?',
      text: `"${lista[i]}" sai da lista e dos fornecedores que a usam.`,
      confirmLabel: 'Excluir',
      danger: true,
    });
    if (ok) gravaSubcategorias(rerender, slug, lista.filter((_, j) => j !== i), lista[i], null, 'Subcategoria excluída.');
  });
}

export function mountAdminCategories(root, rerender) {
  bindSubcategorias(root, rerender);
  // Arrastar e soltar (computador). Os botões ▲ ▼ continuam valendo para celular e teclado.
  let dragSlug = null;
  const clearDropMarks = () => root.querySelectorAll('.drop-before, .drop-after, .dragging')
    .forEach((el) => el.classList.remove('drop-before', 'drop-after', 'dragging'));
  root.addEventListener('dragstart', (ev) => {
    const row = ev.target.closest?.('tr[data-cat-row]');
    if (!row) return;
    dragSlug = row.dataset.catRow;
    ev.dataTransfer.effectAllowed = 'move';
    ev.dataTransfer.setData('text/plain', dragSlug);
    row.classList.add('dragging');
  });
  root.addEventListener('dragover', (ev) => {
    const row = ev.target.closest?.('tr[data-cat-row]');
    if (!row || !dragSlug || row.dataset.catRow === dragSlug) return;
    ev.preventDefault();
    ev.dataTransfer.dropEffect = 'move';
    const rect = row.getBoundingClientRect();
    const after = ev.clientY > rect.top + rect.height / 2;
    root.querySelectorAll('.drop-before, .drop-after').forEach((el) => el.classList.remove('drop-before', 'drop-after'));
    row.classList.add(after ? 'drop-after' : 'drop-before');
  });
  root.addEventListener('dragend', () => { dragSlug = null; clearDropMarks(); });
  root.addEventListener('drop', async (ev) => {
    const row = ev.target.closest?.('tr[data-cat-row]');
    if (!row || !dragSlug) return;
    ev.preventDefault();
    const from = dragSlug;
    const to = row.dataset.catRow;
    const after = row.classList.contains('drop-after');
    dragSlug = null;
    clearDropMarks();
    if (from === to) return;
    const slugs = sortedCategories().map((c) => c.slug).filter((slug) => slug !== from);
    let at = slugs.indexOf(to) + (after ? 1 : 0);
    slugs.splice(at, 0, from);
    await saveCategoryOrder(slugs, rerender);
  });

  const form = root.querySelector('#cat-form');
  const title = root.querySelector('#cat-form-title');
  const cancel = root.querySelector('#cat-cancel');
  const reset = () => {
    form.reset();
    form.elements.slug.value = '';
    title.textContent = 'Nova categoria';
    cancel.hidden = true;
  };
  form.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const f = form.elements;
    const name = f.name.value.trim();
    if (!name) {
      form.querySelector('#err-name').textContent = 'Informe o nome.';
      return;
    }
    const slug = f.slug.value || slugify(name);
    if (!f.slug.value && store.categories.get(slug)) {
      form.querySelector('#err-name').textContent = 'Já existe uma categoria com esse nome.';
      return;
    }
    instant(store.categories.save({
      slug,
      name,
      icon: f.icon.value.trim() || '📦',
      description: f.description.value.trim(),
      subcategories: f.subcategories.value.split(',').map((s) => s.trim()).filter(Boolean),
      status: f.active.checked ? 'active' : 'inactive',
    }), rerender, 'Categoria salva.');
    rerender();
  });
  cancel.addEventListener('click', reset);
  root.addEventListener('click', async (ev) => {
    const edit = ev.target.closest('[data-cat-edit]');
    const toggle = ev.target.closest('[data-cat-toggle]');
    const del = ev.target.closest('[data-cat-del]');
    const up = ev.target.closest('[data-cat-up]');
    const down = ev.target.closest('[data-cat-down]');
    if (up) return moveCategory(up.dataset.catUp, -1, rerender);
    if (down) return moveCategory(down.dataset.catDown, 1, rerender);
    if (edit) {
      const c = store.categories.get(edit.dataset.catEdit);
      form.elements.slug.value = c.slug;
      form.elements.name.value = c.name;
      form.elements.icon.value = c.icon || '';
      form.elements.description.value = c.description || '';
      form.elements.subcategories.value = (c.subcategories || []).join(', ');
      form.elements.active.checked = c.status !== 'inactive';
      title.textContent = `Editar: ${c.name}`;
      cancel.hidden = false;
      form.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
    if (toggle) {
      const c = store.categories.get(toggle.dataset.catToggle);
      instant(store.categories.setFields(c.slug, { status: c.status === 'inactive' ? 'active' : 'inactive' }), rerender, 'Situação atualizada.');
      rerender();
    }
    if (del) {
      const slug = del.dataset.catDel;
      const inUse = store.suppliers.list().filter((s) => s.category === slug).length;
      if (inUse) {
        return toast(`Esta categoria tem ${formatCount(inUse)} fornecedor(es). Troque a categoria deles antes de excluir.`, 'error');
      }
      const ok = await confirmDialog({ title: 'Excluir categoria?', text: `"${catName(slug)}" será removida. Esta ação não pode ser desfeita.`, confirmLabel: 'Excluir', danger: true });
      if (!ok) return;
      const done = await attempt(async () => {
        const result = await store.categories.remove(slug);
        if (!result.ok) throw new Error(result.reason);
      }, 'Categoria excluída.');
      if (done) rerender();
    }
  });
}

// ---------- Bairros e cidades ----------
export function adminRegions() {
  const regs = store.regions.list();
  return adminLayout('regions', 'Bairros e cidades', `
    <section class="card">
      <h2 id="reg-form-title">Novo bairro ou cidade</h2>
      <form class="form-grid" id="reg-form" novalidate>
        <input type="hidden" name="slug">
        <div class="field"><label for="reg-name">Nome *</label><input id="reg-name" name="name" required><span class="field-error" id="err-reg-name" role="alert"></span></div>
        <div class="field"><label for="reg-desc">Descrição</label><input id="reg-desc" name="description" maxlength="160"></div>
        <div class="form-actions"><button class="btn btn-primary" type="submit">Salvar</button><button class="btn btn-ghost" type="button" id="reg-cancel" hidden>Cancelar edição</button></div>
      </form>
    </section>
    <div class="table-wrap">
      <table class="table">
        <thead><tr><th>Nome</th><th>Código</th><th>Fornecedores</th><th>Ações</th></tr></thead>
        <tbody>
          ${regs.map((r) => `
            <tr>
              <td><strong>${e(r.name)}</strong><div class="muted small">${e(r.description || '')}</div></td>
              <td><code>${e(r.slug)}</code></td>
              <td>${store.suppliers.list().filter((s) => s.bairro === r.slug).length}</td>
              <td class="row-actions">
                <button class="btn btn-sm btn-secondary" data-reg-edit="${e(r.slug)}">Editar</button>
                <button class="btn btn-sm btn-danger" data-reg-del="${e(r.slug)}">Excluir</button>
              </td>
            </tr>`).join('')}
        </tbody>
      </table>
    </div>`);
}

export function mountAdminRegions(root, rerender) {
  const form = root.querySelector('#reg-form');
  const title = root.querySelector('#reg-form-title');
  const cancel = root.querySelector('#reg-cancel');
  const reset = () => {
    form.reset();
    form.elements.slug.value = '';
    title.textContent = 'Novo bairro ou cidade';
    cancel.hidden = true;
  };
  form.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const f = form.elements;
    const name = f.name.value.trim();
    if (!name) {
      form.querySelector('#err-reg-name').textContent = 'Informe o nome.';
      return;
    }
    const slug = f.slug.value || slugify(name);
    if (!f.slug.value && store.regions.get(slug)) {
      form.querySelector('#err-reg-name').textContent = 'Já existe com esse nome.';
      return;
    }
    instant(store.regions.save({ slug, name, description: f.description.value.trim() }), rerender, 'Salvo.');
    rerender();
  });
  cancel.addEventListener('click', reset);
  root.addEventListener('click', async (ev) => {
    const edit = ev.target.closest('[data-reg-edit]');
    const del = ev.target.closest('[data-reg-del]');
    if (edit) {
      const r = store.regions.get(edit.dataset.regEdit);
      form.elements.slug.value = r.slug;
      form.elements.name.value = r.name;
      form.elements.description.value = r.description || '';
      title.textContent = `Editar: ${r.name}`;
      cancel.hidden = false;
      form.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
    if (del) {
      const slug = del.dataset.regDel;
      const inUse = store.suppliers.list().filter((s) => s.bairro === slug).length;
      if (inUse) return toast(`Esta região tem ${formatCount(inUse)} fornecedor(es). Troque-os antes de excluir.`, 'error');
      const ok = await confirmDialog({
        title: 'Excluir bairro ou cidade?',
        text: `"${regName(slug)}" será removida. Esta ação não pode ser desfeita.`,
        confirmLabel: 'Excluir',
        danger: true,
      });
      if (!ok) return;
      const done = await attempt(async () => {
        const result = await store.regions.remove(slug);
        if (!result.ok) throw new Error(result.reason);
      }, 'Excluído.');
      if (done) rerender();
    }
  });
}

// ---------- Usuários ----------
export function adminUsers() {
  const users = store.users.list();
  return adminLayout('users', 'Usuários', users.length ? `
    <div class="table-wrap">
      <table class="table">
        <thead><tr><th>Nome</th><th>E-mail</th><th>WhatsApp</th><th>Tipo</th><th>Cadastro</th></tr></thead>
        <tbody>
          ${users.map((u) => `
            <tr>
              <td>${e(u.name)}</td>
              <td>${e(u.email)}</td>
              <td>${u.phone ? e(formatPhone(u.phone)) : '<span class="muted">—</span>'}</td>
              <td>
                <select data-user-type="${e(u.id)}" aria-label="Tipo de ${e(u.name)}">
                  ${[...USER_TYPES, ...(u.type === 'admin' ? ['admin'] : [])]
                    .map((t) => `<option value="${t}" ${u.type === t ? 'selected' : ''}>${t === 'admin' ? 'administrador' : t}</option>`).join('')}
                </select>
              </td>
              <td>${formatDate(u.createdAt)}</td>
            </tr>`).join('')}
        </tbody>
      </table>
    </div>
    <p class="muted small">Contas criadas pelo cadastro do site. Para apagar uma conta, use o painel de autenticação do Supabase.</p>`
    : emptyState('Nenhum usuário cadastrado', 'As contas criadas no site aparecerão aqui.'));
}

export function mountAdminUsers(root, rerender) {
  root.addEventListener('change', async (ev) => {
    const sel = ev.target.closest('[data-user-type]');
    if (!sel) return;
    instant(store.users.setType(sel.dataset.userType, sel.value), rerender, 'Tipo de usuário atualizado.');
    rerender();
  });
}

// ---------- Mensagens recebidas (formulário de contato) ----------
const dataHora = (iso) => {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? '' : d.toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
};

function mensagemHtml(m) {
  const lida = Boolean(m.read_at);
  return `
    <article class="card msg-card${lida ? '' : ' is-nova'}" data-msg="${e(m.id)}">
      <header class="msg-head">
        <div>
          <span class="badge ${lida ? 'badge-approved' : 'badge-pending'}">${lida ? 'Lida' : 'Não lida'}</span>
          <h3>${e(m.subject)}</h3>
          <p class="muted small"><strong>${e(m.name)}</strong> · <a href="mailto:${e(m.email)}">${e(m.email)}</a> · recebida em ${e(dataHora(m.created_at))}</p>
        </div>
      </header>
      <p class="msg-text">${e(m.message)}</p>
      <div class="pay-actions">
        <button class="btn btn-ghost" type="button" data-msg-lida="${lida ? '0' : '1'}">${lida ? 'Marcar como não lida' : 'Marcar como lida'}</button>
        <button class="btn btn-ghost" type="button" data-msg-excluir>Excluir</button>
      </div>
    </article>`;
}

function listaDeMensagensHtml(lista) {
  if (!lista.length) return emptyState('Nenhuma mensagem recebida', 'As mensagens enviadas pelo formulário de contato aparecem aqui.');
  const novas = lista.filter((m) => !m.read_at).length;
  return `
    <p class="muted">${lista.length} ${lista.length === 1 ? 'mensagem' : 'mensagens'}, ${novas} não ${novas === 1 ? 'lida' : 'lidas'}. As mais recentes aparecem primeiro.</p>
    <div class="msg-list">${lista.map(mensagemHtml).join('')}</div>`;
}

export function adminMessages() {
  return adminLayout('messages', 'Mensagens recebidas', `
    <p class="muted">Mensagens enviadas pelo formulário de contato. Só administradores veem esta tela.</p>
    <div data-mensagens aria-live="polite"><p class="muted">Carregando mensagens…</p></div>`);
}

export function mountAdminMessages(root) {
  const box = root.querySelector('[data-mensagens]');
  let lista = [];
  const desenha = () => {
    box.innerHTML = listaDeMensagensHtml(lista);
    mostraNaoLidas(lista.filter((m) => !m.read_at).length);
  };
  const carrega = () => api.loadContactMessages().then(
    (linhas) => { lista = linhas; desenha(); },
    () => { box.innerHTML = `<div class="card"><p>Não foi possível carregar as mensagens.</p><button class="btn btn-primary" type="button" data-msg-recarregar>Tentar de novo</button></div>`; },
  );
  carrega();

  // O ouvinte fica na área desta tela (recriada a cada desenho), não no elemento fixo da página.
  root.querySelector('.admin-main').addEventListener('click', async (ev) => {
    if (ev.target.closest('[data-msg-recarregar]')) {
      box.innerHTML = '<p class="muted">Carregando mensagens…</p>';
      return carrega();
    }
    const card = ev.target.closest('[data-msg]');
    if (!card) return;
    const m = lista.find((x) => x.id === card.dataset.msg);
    if (!m) return;
    const botaoLida = ev.target.closest('[data-msg-lida]');
    if (botaoLida) {
      const lida = botaoLida.dataset.msgLida === '1';
      botaoLida.disabled = true;
      const ok = await attempt(async () => {
        const salvo = await api.setContactMessageRead(m.id, lida);
        m.read_at = salvo.read_at;
      }, lida ? 'Mensagem marcada como lida.' : 'Mensagem marcada como não lida.');
      if (!ok) botaoLida.disabled = false;
      else desenha();
      return;
    }
    if (ev.target.closest('[data-msg-excluir]')) {
      const sim = await confirmDialog({
        title: 'Excluir a mensagem?',
        text: `A mensagem de ${m.name} ("${m.subject}") será apagada de vez. Não dá para desfazer.`,
        confirmLabel: 'Excluir',
        danger: true,
      });
      if (!sim) return;
      if (await attempt(() => api.deleteContactMessage(m.id), 'Mensagem excluída.')) {
        lista = lista.filter((x) => x.id !== m.id);
        desenha();
      }
    }
  });
}

// ---------- Pagamentos (Pix) ----------
const planName = (id) => PLANS.find((p) => p.id === id)?.name || id;
const isLive = (s) => s.status === 'active' && new Date(s.expiresAt).getTime() > Date.now();

function payClient(s) {
  return `<strong>${e(s.userName || 'Sem nome')}</strong><br><span class="muted small">${e(s.userEmail)}</span>`;
}

function payTable(rows, columns) {
  return `
    <div class="table-wrap">
      <table class="table">
        <thead><tr>${columns.map((c) => `<th>${c.label}</th>`).join('')}</tr></thead>
        <tbody>${rows.map((s) => `<tr>${columns.map((c) => `<td>${c.cell(s)}</td>`).join('')}</tr>`).join('')}</tbody>
      </table>
    </div>`;
}

export function adminPayments() {
  // Os pagamentos entram sozinhos pelo Mercado Pago (webhook), então não há fila de conferência manual.
  const all = store.subscriptions.adminList();
  const active = all.filter(isLive);
  const closed = all.filter((s) => s.status !== 'pending' && !active.includes(s));

  const activeTable = payTable(active, [
    { label: 'Cliente', cell: payClient },
    { label: 'Plano', cell: (s) => e(planName(s.planId)) },
    { label: 'Válida até', cell: (s) => formatDate(s.expiresAt) },
    { label: '', cell: (s) => `<button class="btn btn-ghost" type="button" data-pay-cancel="${e(s.id)}">Cancelar acesso</button>` },
  ]);
  const closedTable = payTable(closed, [
    { label: 'Cliente', cell: payClient },
    { label: 'Situação', cell: (s) => (s.status === 'cancelled' ? 'Cancelada' : 'Vencida') },
    { label: 'Válida até', cell: (s) => (s.status === 'pending' ? '' : formatDate(s.expiresAt)) },
    { label: 'Observação', cell: (s) => `<span class="muted small">${e(s.paymentNote)}</span>` },
  ]);

  return adminLayout('payments', 'Pagamentos', `
    <p class="muted">Os pagamentos do Mercado Pago liberam o acesso automaticamente, assim que são aprovados. Aqui você acompanha as assinaturas e pode cancelar acessos.</p>
    <h2>Assinaturas ativas (${active.length})</h2>
    ${active.length ? activeTable : emptyState('Nenhuma assinatura ativa', 'As assinaturas confirmadas aparecem aqui até o prazo acabar.')}
    ${closed.length ? `<h2>Encerradas ou recusadas (${closed.length})</h2>${closedTable}` : ''}`);
}

export function mountAdminPayments(root, rerender) {
  root.addEventListener('click', async (ev) => {
    const cancelBtn = ev.target.closest('[data-pay-cancel]');
    const find = (id) => store.subscriptions.adminList().find((s) => s.id === id);

    if (cancelBtn) {
      const s = find(cancelBtn.dataset.payCancel);
      if (!s) return toast('Assinatura não encontrada. Atualize a página.', 'error');
      const yes = await confirmDialog({
        title: 'Cancelar o acesso?',
        text: `${s.userName || s.userEmail} perde o acesso aos contatos agora. O histórico fica registrado.`,
        confirmLabel: 'Cancelar acesso',
        danger: true,
      });
      if (!yes) return;
      if (await attempt(() => store.subscriptions.cancel(s.id, 'Cancelada pelo administrador'), 'Acesso cancelado.')) rerender();
    }
  });
}

// ---------- Contas de teste ----------
export function adminTestes() {
  const duracoes = [[30, '30 minutos'], [60, '1 hora'], [120, '2 horas'], [180, '3 horas']];
  const formTeste = `
    <section class="card" id="teste-area">
      <h2>Criar conta de teste</h2>
      <p class="muted small">A pessoa vê as fichas dos fornecedores, sem os contatos. Ao fim do prazo, o acesso acaba sozinho e aparece o botão para assinar. A senha aparece só uma vez.</p>
      <form class="form" id="teste-form" novalidate>
        <div class="field"><label for="t-nome">Nome</label><input id="t-nome" name="nome" required></div>
        <div class="field"><label for="t-email">E-mail</label><input id="t-email" name="email" type="email" required></div>
        <div class="field"><label for="t-minutos">Duração</label>
          <select id="t-minutos" name="minutos">${duracoes.map(([v, l]) => `<option value="${v}">${l}</option>`).join('')}</select>
        </div>
        <button class="btn btn-primary" type="submit">Criar conta de teste</button>
      </form>
      <div id="teste-resultado" role="status"></div>
    </section>`;

  return adminLayout('tests', 'Contas de teste', `
    <p class="muted">Contas de teste para quem está conhecendo a plataforma. Ficam separadas dos pagamentos.</p>
    ${formTeste}`);
}

export function mountAdminTestes(root) {
  root.addEventListener('submit', async (ev) => {
    if (ev.target.id !== 'teste-form') return;
    ev.preventDefault();
    const form = ev.target;
    const botao = form.querySelector('button[type="submit"]');
    const saida = root.querySelector('#teste-resultado');
    botao.disabled = true;
    try {
      const resposta = await api.criarContaTeste({
        nome: form.nome.value,
        email: form.email.value,
        minutos: Number(form.minutos.value),
      });
      const fim = formatDate(resposta.expiraEm);
      saida.innerHTML = `
        <div class="notice">
          <p>Conta criada. Envie estes dados para a pessoa:</p>
          <p><strong>E-mail:</strong> ${e(resposta.email)}<br><strong>Senha temporária:</strong> <code>${e(resposta.senha)}</code></p>
          <p class="muted small">Acesso até ${e(fim)}. Anote a senha agora: ela não aparece de novo.</p>
        </div>`;
      form.reset();
    } catch (err) {
      toast(err.message || 'Não foi possível criar a conta de teste.', 'error');
    } finally {
      botao.disabled = false;
    }
  });
}

// ---------- Notificações (avisos no celular do administrador) ----------
const TIPO_AVISO = { nova: 'Nova assinatura', renovacao: 'Renovação', teste: 'Teste' };
const ERRO_APARELHO = { UNREGISTERED: 'o aparelho não aceita mais avisos (reative neste aparelho)', NOT_FOUND: 'o aparelho não aceita mais avisos' };
const dataAviso = (iso) => new Date(iso).toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo', dateStyle: 'short', timeStyle: 'short' });

export function adminNotificacoes() {
  return adminLayout('notifications', 'Notificações', `
    <p class="muted">Você recebe um aviso no celular toda vez que uma assinatura é aprovada. No iPhone, o site precisa estar na Tela de Início.</p>
    <section class="card" id="push-aparelho">
      <h2>Este aparelho</h2>
      <div id="push-situacao" role="status"></div>
      <p><button class="btn btn-primary" type="button" data-push="ativar">Ativar notificações neste aparelho</button></p>
    </section>
    <section class="card">
      <h2>Aparelhos que recebem o aviso</h2>
      <div id="push-aparelhos"><p class="muted">Carregando…</p></div>
    </section>
    <section class="card">
      <h2>Enviar teste</h2>
      <p class="muted small">Envia um aviso de teste para os aparelhos ativos, para conferir a configuração.</p>
      <div id="push-config"></div>
      <p><button class="btn" type="button" data-push="teste">Enviar aviso de teste</button></p>
    </section>
    <section class="card">
      <h2>Últimos avisos</h2>
      <div id="push-envios"><p class="muted">Carregando…</p></div>
    </section>`);
}

function situacaoDeste(root) {
  const motivo = motivoSemAtivacao();
  const saida = root.querySelector('#push-situacao');
  const botao = root.querySelector('[data-push="ativar"]');
  if (motivo) {
    saida.innerHTML = `<div class="notice"><p>${e(motivo)}</p></div>`;
    botao.disabled = true;
    return;
  }
  const permissao = suportaPush() ? Notification.permission : 'unsupported';
  const texto = { granted: 'Permissão concedida neste aparelho.', denied: 'Permissão negada. Libere as notificações nos ajustes do aparelho.' }[permissao]
    || 'Ainda não ativado neste aparelho.';
  saida.innerHTML = `<p class="muted small">${e(texto)}</p>`;
  botao.disabled = false;
}

function desenhaPainelPush(root, dados) {
  const configBox = root.querySelector('#push-config');
  configBox.innerHTML = dados.configurado ? '' : `<div class="notice"><p>O servidor ainda não tem a conta de serviço do Firebase. Os avisos ficam desligados até ela ser cadastrada na Vercel.</p></div>`;
  root.querySelector('[data-push="teste"]').disabled = !dados.configurado;

  const aparelhos = root.querySelector('#push-aparelhos');
  aparelhos.innerHTML = dados.dispositivos.length ? `<ul class="push-lista">${dados.dispositivos.map((d) => {
    const erro = d.ultimo_erro ? ` · erro: ${e(ERRO_APARELHO[d.ultimo_erro] || 'falha no último envio')}` : '';
    const ultimo = d.ultimo_envio_em ? ` · último aviso ${e(dataAviso(d.ultimo_envio_em))}` : '';
    return `<li>
      <div><strong>${e(d.nome || 'Aparelho')}</strong><br><span class="muted small">${d.ativo ? 'Ativo' : 'Desativado'}${ultimo}${erro}</span></div>
      <div class="actions">
        <button class="btn btn-sm" type="button" data-aparelho="${e(d.id)}" data-acao="${d.ativo ? 'desativar' : 'ativar'}">${d.ativo ? 'Desativar' : 'Ativar'}</button>
        <button class="btn btn-sm" type="button" data-aparelho="${e(d.id)}" data-acao="remover">Remover</button>
      </div>
    </li>`;
  }).join('')}</ul>` : '<p class="muted">Nenhum aparelho registrado ainda.</p>';

  const envios = root.querySelector('#push-envios');
  envios.innerHTML = dados.envios.length ? `<ul class="push-lista">${dados.envios.map((v) => `<li>
      <div><strong>${e(TIPO_AVISO[v.tipo] || v.tipo)}</strong><br><span class="muted small">${e(v.titulo)}</span></div>
      <div class="muted small">${e(dataAviso(v.criado_em))}<br>${v.entregues} de ${v.dispositivos} entregues${v.falhas ? ` · ${v.falhas} falha(s)` : ''}</div>
    </li>`).join('')}</ul>` : '<p class="muted">Nenhum aviso enviado ainda.</p>';
}

export function mountAdminNotificacoes(root) {
  situacaoDeste(root);
  const carrega = async () => {
    try {
      desenhaPainelPush(root, await estadoPush());
    } catch (err) {
      toast(err.message || 'Não foi possível carregar as notificações.', 'error');
    }
  };
  root.addEventListener('click', async (ev) => {
    const ativar = ev.target.closest('[data-push="ativar"]');
    const teste = ev.target.closest('[data-push="teste"]');
    const aparelho = ev.target.closest('[data-aparelho]');
    try {
      if (ativar) {
        ativar.disabled = true;
        await ativarNesteAparelho();
        toast('Notificações ativadas neste aparelho.', 'info');
        situacaoDeste(root);
        await carrega();
      } else if (teste) {
        teste.disabled = true;
        const r = await enviaTeste();
        toast(`Teste enviado: ${r.entregues} de ${r.dispositivos} aparelho(s).`, 'info');
        await carrega();
      } else if (aparelho) {
        const acao = aparelho.dataset.acao;
        if (acao === 'remover') {
          const ok = await confirmDialog({ title: 'Remover aparelho?', text: 'Ele deixa de receber os avisos. Para voltar a receber, ative de novo neste aparelho.', confirmLabel: 'Remover', danger: true });
          if (!ok) return;
        }
        await mudaAparelho(aparelho.dataset.aparelho, acao);
        await carrega();
      }
    } catch (err) {
      toast(err.message || 'Não foi possível concluir.', 'error');
    } finally {
      if (ativar) ativar.disabled = false;
      if (teste) teste.disabled = false;
    }
  });
  carrega();
  escutaSePermitido();
}

// ---------- Backup e migração ----------
export function adminBackup() {
  const backup = readLocalBackupSafe();
  const local = backup
    ? `<p>Encontrei <strong>${formatCount(backup.suppliers.length)}</strong> fornecedores, <strong>${formatCount(backup.categories.length)}</strong> categorias e <strong>${formatCount(backup.regions.length)}</strong> bairros guardados <em>neste navegador</em>, da versão anterior do site.</p>
       <button class="btn btn-primary" type="button" data-backup-download>Baixar backup (JSON)</button>
       <p class="muted small">Guarde o arquivo. Depois, abra o site publicado, entre como administrador, vá em Backup e migração e restaure o arquivo lá.</p>`
    : '<p class="muted">Não há dados antigos guardados neste navegador. Esta área só serve para migrar os cadastros feitos na versão anterior.</p>';
  return adminLayout('backup', 'Backup e migração', `
    <section class="card">
      <h2>1. Backup deste navegador</h2>
      ${local}
    </section>
    <section class="card">
      <h2>2. Restaurar backup no banco</h2>
      <p class="muted">Escolha o arquivo JSON gerado no passo 1. Os fornecedores entram com o mesmo status que tinham. Contas e favoritos não são importados.</p>
      <input type="file" accept="application/json,.json" data-backup-file>
      <div data-backup-preview></div>
    </section>
    <section class="card">
      <h2>3. Limpar imagens não usadas</h2>
      <p class="muted">Procura no armazenamento arquivos que nenhum fornecedor usa (logo ou foto) e que têm mais de 24 horas. A verificação só lista. Nada é apagado sem a sua confirmação.</p>
      <button class="btn btn-secondary" type="button" data-orphans-scan>Verificar imagens não usadas</button>
      <div data-orphans-result></div>
    </section>`);
}

function readLocalBackupSafe() {
  try {
    return readLocalBackup(window.localStorage);
  } catch {
    return null;
  }
}

export function mountAdminBackup(root) {
  let pending = null;
  let orphanList = [];
  root.addEventListener('click', async (ev) => {
    if (ev.target.closest('[data-orphans-scan]')) {
      const out = root.querySelector('[data-orphans-result]');
      out.innerHTML = '<p class="muted">Verificando...</p>';
      try {
        orphanList = await store.images.orphans();
        out.innerHTML = orphanList.length
          ? `<p>Encontrei <strong>${formatCount(orphanList.length)}</strong> imagem(ns) não usada(s).</p>
             <button class="btn btn-secondary" type="button" data-orphans-run>Apagar ${formatCount(orphanList.length)} imagem(ns)</button>`
          : '<p class="muted">Nenhuma imagem não usada.</p>';
      } catch (err) {
        orphanList = [];
        out.innerHTML = `<p class="muted">Não foi possível verificar: ${e(err.message)}</p>`;
      }
      return;
    }
    if (ev.target.closest('[data-orphans-run]') && orphanList.length) {
      const lista = orphanList;
      const ok = await confirmDialog({
        title: 'Apagar imagens não usadas?',
        text: `${formatCount(lista.length)} arquivo(s) serão apagados do armazenamento. Não é possível desfazer.`,
        confirmLabel: 'Apagar',
      });
      if (!ok) return;
      orphanList = [];
      const out = root.querySelector('[data-orphans-result]');
      try {
        const falharam = await store.images.removeOrphans(lista);
        out.innerHTML = falharam.length
          ? `<p class="muted">${formatCount(lista.length - falharam.length)} apagada(s). ${formatCount(falharam.length)} não puderam ser apagadas; tente de novo.</p>`
          : `<p class="muted">${formatCount(lista.length)} imagem(ns) apagada(s).</p>`;
      } catch (err) {
        out.innerHTML = `<p class="muted">Não foi possível apagar: ${e(err.message)}</p>`;
      }
      return;
    }
    if (ev.target.closest('[data-backup-download]')) {
      const backup = readLocalBackupSafe();
      if (!backup) return toast('Não há dados para exportar.', 'error');
      const blob = new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `backup-fornecedores-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      return;
    }
    if (ev.target.closest('[data-backup-run]') && pending) {
      const ok = await confirmDialog({
        title: 'Restaurar backup?',
        text: `${pending.suppliers.length} fornecedores serão gravados no banco. Fornecedores com o mesmo nome e a mesma cidade podem ficar duplicados.`,
        confirmLabel: 'Restaurar',
      });
      if (!ok) return;
      const data = pending;
      pending = null;
      const preview = root.querySelector('[data-backup-preview]');
      preview.innerHTML = '<p class="muted">Gravando no banco... não feche esta página.</p>';
      try {
        const res = await importBackup(store, data);
        preview.innerHTML = `
          <p><strong>${formatCount(res.suppliers)}</strong> fornecedores, <strong>${formatCount(res.categories)}</strong> categorias e <strong>${formatCount(res.regions)}</strong> bairros gravados.</p>
          ${res.skipped ? `<p class="small">${formatCount(res.skipped)} fornecedor(es) já existiam no banco (mesmo endereço) e não foram gravados de novo.</p>` : ''}
          ${res.errors.length ? `<p class="small">Não foi possível gravar ${formatCount(res.errors.length)} item(ns):</p><ul class="small">${res.errors.map((m) => `<li>${e(m)}</li>`).join('')}</ul>` : ''}
          <a class="btn btn-secondary" href="/admin/fornecedores">Ver fornecedores</a>`;
      } catch (err) {
        preview.innerHTML = '';
        toast(err.message || 'Falha ao gravar o backup.', 'error');
      }
    }
  });
  root.addEventListener('change', async (ev) => {
    const input = ev.target.closest('[data-backup-file]');
    if (!input) return;
    const preview = root.querySelector('[data-backup-preview]');
    const f = input.files?.[0];
    if (!f) return;
    const parsed = parseBackup(await f.text());
    if (!parsed.ok) {
      pending = null;
      preview.innerHTML = `<p class="notice notice-warn">${e(parsed.reason)}</p>`;
      return;
    }
    pending = parsed.data;
    preview.innerHTML = `
      <div class="import-summary">
        <p><strong>${formatCount(pending.suppliers.length)}</strong> fornecedores, <strong>${formatCount(pending.categories.length)}</strong> categorias e <strong>${formatCount(pending.regions.length)}</strong> bairros prontos para gravar.</p>
        <button class="btn btn-primary" type="button" data-backup-run>Gravar no banco</button>
      </div>`;
  });
}

export { formatCount };
