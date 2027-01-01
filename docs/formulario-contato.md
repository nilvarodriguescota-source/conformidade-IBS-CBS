# Página Fale Conosco: ligar o envio ao e-mail

A página `/contato` usa o formulário do Netlify. O e-mail de destino não fica no código: é
configurado uma vez no painel, no projeto do Netlify em que o site está no ar.

1. Entre em app.netlify.com e abra o projeto do site.
2. No menu do projeto, abra **Forms** e ative a detecção de formulários (**Enable form detection**).
3. Publique o site de novo: **Deploys → Trigger deploy → Deploy site**. O formulário `contato` passa a aparecer em **Forms**.
4. Em **Forms**, abra as notificações de formulário (**Form notifications**), escolha **Email notification**,
   evento **New form submission**, e-mail `saboresestrategicosconsultoria@gmail.com`, formulário `contato`. Deixe
   o assunto em branco: vale o que o visitante escreveu.
5. Mande uma mensagem de teste pela página e confira a caixa de entrada e o spam.

Enquanto isso não for feito, o Netlify recusa o envio e a página avisa o visitante, oferecendo mandar
o mesmo texto pelo e-mail dele. As mensagens também ficam guardadas em **Forms**; as que o Netlify
considerar spam ficam na aba de spam e não geram e-mail.

Responder ao aviso responde direto ao visitante (campo `email`).

**Hostinger:** lá não existe o formulário do Netlify. Antes de mudar o site para a Hostinger, é preciso
trocar o envio em `site/servicos/mensagem.ts`.
