# Melissa PO Token API

API pública para gerar YouTube Proof-of-Origin Tokens (PO Tokens), usando o provider oficial da comunidade [bgutil-ytdlp-pot-provider](https://github.com/Brainicism/bgutil-ytdlp-pot-provider).

Este repositório foi convertido para o serviço PO Token. O antigo projeto IPTV não faz mais parte da branch principal.

## Deploy no Hostless

- Diretório de trabalho: raiz do repositório.
- Build command: pode ficar vazio.
- Start command: `npm start`.
- Runtime: Node.js 22 ou superior.
- Git deve estar disponível no ambiente.

No primeiro início, `npm start` baixa a versão 2.0.2 do BGUtils, instala as dependências e compila o provider. Nas reinicializações seguintes, reutiliza a instalação existente.

## Endpoints

### Health check

```http
GET /health
```

### Gerar token

```http
POST /get_pot
Content-Type: application/json
```

Para gerar usando o visitor data obtido pelo próprio provider:

```json
{}
```

Para fornecer o content binding:

```json
{
  "content_binding": "VIDEO_ID"
}
```

A resposta de sucesso é o JSON original do BGUtils, com `poToken`, `contentBinding` e `expiresAt`.

Exemplo cURL:

```bash
curl -X POST "https://SEU-DOMINIO/get_pot" \
  -H "Content-Type: application/json" \
  -d '{"content_binding":"VIDEO_ID"}'
```

## Uso público

- Sem conta.
- Sem senha.
- Sem API key.
- Sem cota fixa por usuário.
- Até `MAX_CONCURRENT` gerações simultâneas. Ao atingir esse limite, a API responde HTTP 429 até liberar uma vaga.

## Variáveis

| Variável | Padrão | Função |
|---|---:|---|
| `PORT` | 8080 | Porta pública |
| `PROVIDER_PORT` | 4416 | Porta interna do BGUtils |
| `MAX_CONCURRENT` | 4 | Gerações simultâneas |

O provider interno escuta somente em `127.0.0.1`; apenas o gateway HTTP público fica exposto.

## Notas

PO Tokens não garantem que toda requisição ao YouTube funcione. Bloqueios por IP, conta, região ou mudanças do próprio YouTube continuam independentes.

O BGUtils é distribuído sob GPL-3.0-only. O script de instalação baixa uma versão upstream fixada, sem copiar o código-fonte do provider para este repositório.
