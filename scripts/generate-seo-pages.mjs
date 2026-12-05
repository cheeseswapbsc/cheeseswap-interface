import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const scriptDir = dirname(fileURLToPath(import.meta.url))
const rootDir = resolve(scriptDir, '..')
const buildDir = resolve(rootDir, 'build')
const siteUrl = 'https://cheeseswap.app'
const routes = JSON.parse(await readFile(resolve(rootDir, 'seo/routes.json'), 'utf8'))
const template = await readFile(resolve(buildDir, 'index.html'), 'utf8')

function escapeHtml(value) {
  return String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;')
}

function escapeXml(value) {
  return String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&apos;')
}

function canonicalPath(path) {
  return path === '/' ? '/' : `${path}/`
}

function renderSections(page) {
  const sections = (page.sections || [])
    .map(
      section =>
        `<section><h2>${escapeHtml(section.heading)}</h2><p>${escapeHtml(section.text)}</p></section>`
    )
    .join('')
  const heading = page.heading ? `<h1>${escapeHtml(page.heading)}</h1>` : ''
  const intro = page.intro ? `<p>${escapeHtml(page.intro)}</p>` : ''

  return `<main id="seo-fallback">${heading}${intro}${sections}<p>Enable JavaScript to use the CheeseSwap application.</p></main>`
}

function renderJsonLd(page, canonicalUrl) {
  const data =
    page.path === '/'
      ? {
          '@context': 'https://schema.org',
          '@graph': [
            { '@type': 'Organization', name: 'CheeseSwap', url: siteUrl, logo: `${siteUrl}/twitter-card.jpg` },
            { '@type': 'WebSite', name: 'CheeseSwap', url: siteUrl },
            {
              '@type': 'WebApplication',
              name: 'CheeseSwap',
              url: siteUrl,
              applicationCategory: 'FinanceApplication',
              operatingSystem: 'Web'
            }
          ]
        }
      : {
          '@context': 'https://schema.org',
          '@type': page.schemaType || 'WebPage',
          name: page.title,
          description: page.description,
          url: canonicalUrl
        }

  return JSON.stringify(data).replaceAll('<', '\\u003c')
}

function renderPage(page) {
  const canonicalUrl = `${siteUrl}${canonicalPath(page.path)}`
  const replacements = {
    __SEO_TITLE__: escapeHtml(page.title),
    __SEO_DESCRIPTION__: escapeHtml(page.description),
    __SEO_ROBOTS__: page.indexable ? 'index,follow' : 'noindex,follow',
    __SEO_CANONICAL__: escapeHtml(canonicalUrl),
    __SEO_IMAGE__: `${siteUrl}/twitter-card.jpg`,
    __SEO_JSONLD__: renderJsonLd(page, canonicalUrl),
    __SEO_FALLBACK__: renderSections(page)
  }

  return template.replace(/__SEO_[A-Z_]+__/g, placeholder => {
    const replacement = replacements[placeholder]
    if (replacement === undefined) throw new Error(`Unknown SEO template placeholder: ${placeholder}`)
    return replacement
  })
}

for (const page of routes.staticPages) {
  const outputPath = resolve(buildDir, `.${page.path}`, 'index.html')
  await mkdir(dirname(outputPath), { recursive: true })
  await writeFile(outputPath, renderPage(page))
}

const sitemapEntries = routes.staticPages
  .filter(page => page.indexable)
  .map(
    page =>
      `<url><loc>${escapeXml(`${siteUrl}${canonicalPath(page.path)}`)}</loc><lastmod>${new Date()
        .toISOString()
        .slice(0, 10)}</lastmod></url>`
  )
  .join('')

await writeFile(
  resolve(buildDir, 'sitemap.xml'),
  `<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${sitemapEntries}</urlset>\n`
)
