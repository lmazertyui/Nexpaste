# NexPaste

A small paste-sharing app for Netlify. It supports permanent page links, editable pastes, plain-text RAW URLs, a JSON API, and version history.

## Deploy
1. Upload this folder to a GitHub repository.
2. Import the repository in Netlify.
3. Deploy. `netlify.toml` configures the static site and serverless function.
4. Netlify Blobs is used for persistent storage; deploy on Netlify (not by opening `index.html` locally).

## API
- `POST /api/pastes` JSON body: `{ "title": "Example", "language": "lua", "content": "print('hello')" }`
- `GET /api/pastes/:id` returns paste metadata and content as JSON.
- `GET /raw/:id` returns only the raw text (`text/plain`).
- `PUT /api/pastes/:id` updates a paste. Send `X-Edit-Token: <editToken>` and a JSON body with `content` (optional `title`, `language`).

The creation response contains `id`, `editToken`, `url`, `rawUrl`, and `apiUrl`. The edit token is a secret: save it. The browser stores it locally on the device used to create the paste. Public pastes can be read by anyone who has the link. Do not publish passwords, API keys, or private information.

The API is compatible with tools that can make ordinary HTTPS GET requests. For an AI assistant, provide the `/raw/:id` URL or `/api/pastes/:id` URL. The assistant must have web/API access enabled to fetch it.
