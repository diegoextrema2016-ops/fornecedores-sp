// Meta Pixel e aviso de cookies na página de entrada (/). Usa os mesmos módulos do site,
// então o pixel só carrega com ID configurado, domínio autorizado e consentimento.
import { iniciaRastreamento, paginaVista } from '/js/rastreamento.js';
import { mostraAvisoDeCookies } from '/js/consentimento.js';

iniciaRastreamento();
mostraAvisoDeCookies();
paginaVista('/');
