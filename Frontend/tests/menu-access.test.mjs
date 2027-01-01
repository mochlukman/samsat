import assert from 'node:assert/strict'
import test from 'node:test'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router-dom'
import { createServer } from 'vite'

test('Manajemen User checks both administrator status and menu grants', async (t) => {
  const server = await createServer({
    configFile: false,
    server: { middlewareMode: true, ws: false, hmr: false, watch: null },
    optimizeDeps: { noDiscovery: true },
    esbuild: { jsx: 'automatic' },
  })
  t.after(() => server.close())
  const { RequireMenuAccess } = await server.ssrLoadModule('/src/app/router/menuAccessGuard.tsx')
  const pages = ['daftar-menu', 'group-user', 'hak-akses', 'daftar-user']
  const grants = pages.map(page => '/manajemen-user/' + page)
  t.after(() => { delete globalThis.window })

  function canOpen(kdgroup, path, allowedPaths = grants) {
    const access = JSON.stringify({ kdgroup, allowedPaths })
    globalThis.window = { sessionStorage: { getItem: () => access } }
    const view = createElement(MemoryRouter, { initialEntries: ['/manajemen-user/' + path] },
      createElement(RequireMenuAccess, null, 'allowed'))
    return renderToStaticMarkup(view) === 'allowed'
  }

  for (const path of [...pages, 'daftar-menu/tambah', 'group-user/edit/UPT', 'daftar-user/edit/1']) {
    assert.equal(canOpen('administrator', path), true, path)
    assert.equal(canOpen('ADMINUPT', path), path === 'daftar-user', path)
  }
  assert.equal(canOpen('ADMINISTRATOR', 'hak-akses', ['/homepage/dashboard']), false)
})
