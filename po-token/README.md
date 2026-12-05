# Melissa PO Token API

Serviço público e independente para gerar Proof-of-Origin Tokens (PO Tokens) usando o projeto upstream [bgutil-ytdlp-pot-provider](https://github.com/Brainicism/bgutil-ytdlp-pot-provider).

Esta aplicação fica isolada em `po-token/`. Ela não altera o relay IPTV, o cache, o cliente nem o `package.json` da raiz.

## Requisitos

- Node.js 22 ou superior.
- npm 9 ou superior.
- Git disponível durante a etapa de instalação.

## Instalação

Configure o diretório de trabalho da implantação Hostless como `po-token`.

Comando de build:

```sh
npm run setup:provider
```

Comando de inicialização:

```sh
npm start
```

O script baixa a versão fixa 2.0.2 do BGUtils, instala as dependências do servidor e compila o TypeScript. O processo principal inicia o provider apenas em `127.0.0.1` e publica somente o gateway da API na porta `PORT`.

## Endpoints públicos

### Health

```http
GET /health
```

### Gerar PO Token

```http
POST /get_pot
Content-Type: application/json
```

Exemplo mínimo:

```json
{}
```

Com content binding:

```json
{
  "content_binding": "VIDEO_ID"
}
```

Com challenge:

```json
{
  "content_binding": "VIDEO_ID",
  "challenge": "CHALLENGE"
}
```

Resposta de sucesso: JSON retornado pelo BGUtils, incluindo `poToken`, `contentBinding` e `expiresAt`.

Campos aceitos: `content_binding`, `challenge` e `bypass_cache`. Campos de proxy, endereço de origem e desativação de TLS não são expostos pelo gateway.

## Proteções

- Sem conta, senha ou API key para consumidores.
- O provider interno não fica exposto à internet: escuta somente em loopback.
- O gateway valida os campos recebidos e limita o corpo a 256 KiB.
- Até `MAX_CONCURRENT` gerações simultâneas; excedentes recebem HTTP 429. Não existe cota fixa por minuto.
- `MAX_CONCURRENT` padrão: 4.
- `PROVIDER_PORT` padrão: 4416.
- `PORT` é fornecida pela plataforma.

O limite de concorrência é proteção contra saturação, não autenticação. Como a API é pública, qualquer pessoa pode consumi-la e os recursos da máquina são compartilhados.

## Observações

PO Tokens não garantem que toda requisição ao YouTube funcione nem removem bloqueios independentes baseados em IP ou conta. Os endpoints standalone do BGUtils são descritos pelo próprio projeto como instáveis e podem mudar entre versões.

O BGUtils é um projeto separado, licenciado sob GPL-3.0-only. Esta aplicação baixa a versão upstream fixada no momento do build em vez de copiar seu código-fonte para este repositório.
