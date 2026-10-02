# Painel administrativo Rio Grandense

Interface React para gerenciar funcionários, vendedores e clientes pelas rotas `/admin/*` da API. O painel valida a sessão em `/auth/me` e só libera os cadastros para contas com perfil `admin`. Na lista de clientes, a permissão do portal pode ser ativada ou desativada diretamente na tabela.

O painel inclui tema claro e escuro persistente, busca e paginação local das tabelas. Como o contrato OpenAPI não expõe uma rota de upload, a foto escolhida para um vendedor é reduzida para até 800 px, convertida para WebP/Data URL e enviada no campo textual `FOTO`. Também é possível informar uma URL de imagem nesse campo.

## Configuração

Defina `VITE_API_URL` com a origem da API (sem barra no final). Se ela não for definida, as requisições usam a mesma origem do painel.

```env
VITE_API_URL=https://sua-api.example.com
```

Para iniciar localmente, instale as dependências e rode `npm run dev`. A tela de entrada envia usuário e senha como formulário OAuth2 para `/auth/login`; o token retornado fica salvo no armazenamento local do navegador.
