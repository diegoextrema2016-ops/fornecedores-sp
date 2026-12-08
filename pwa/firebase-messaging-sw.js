// Service worker do Firebase Cloud Messaging: recebe os avisos mesmo com o site fechado.
// Os valores abaixo são públicos e precisam ser iguais aos de js/config.js (tests/push-cliente.test.mjs confere).
// Não coloque segredos aqui: a conta de serviço fica só na Vercel.
importScripts('https://cdn.jsdelivr.net/npm/firebase@10.14.1/firebase-app-compat.js');
importScripts('https://cdn.jsdelivr.net/npm/firebase@10.14.1/firebase-messaging-compat.js');

firebase.initializeApp({
  apiKey: 'AIzaSyB4sdCCjgvetonCNnAE66UfYSkCGjEyQOw',
  authDomain: 'fornecedores-sp.firebaseapp.com',
  projectId: 'fornecedores-sp',
  storageBucket: 'fornecedores-sp.firebasestorage.app',
  messagingSenderId: '182620263728',
  appId: '1:182620263728:web:d2230c13dafb9e8023e4f5',
});

// Com o campo "notification" na mensagem, o navegador mostra o aviso sozinho.
// Este bloco só cuida do toque: abre (ou foca) o painel no link recebido.
firebase.messaging();

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const dados = event.notification.data || {};
  const link = (dados.FCM_MSG && dados.FCM_MSG.data && dados.FCM_MSG.data.link) || dados.link || '/admin/pagamentos';
  const destino = new URL(link, self.location.origin).href;
  event.waitUntil((async () => {
    const abertas = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    const janela = abertas.find((c) => c.url.startsWith(self.location.origin));
    if (janela) {
      await janela.focus();
      return janela.navigate(destino);
    }
    return self.clients.openWindow(destino);
  })());
});
