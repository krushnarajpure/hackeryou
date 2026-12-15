import ArticleDetailLayout from './ArticleDetailLayout'
import { ArticleHeader } from './ArticleHeader'
import { WATER_CAMPER_ARTICLE, WATER_CAMPER_ARTICLE_MARKDOWN } from '../data/waterCamperArticle'
import './StartupStoryCamperArticle.css'

const articleBody = WATER_CAMPER_ARTICLE_MARKDOWN.replace(/^# .+\r?\n+/, '')
const inlinePattern = /\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)|\*\*(.+?)\*\*|`([^`]+)`/g
const tableRowPattern = /^\s*([^|]+)\s*\|\s*([^|]+)\s*$/
const listItemPattern = /^(\s*)([-*]|[0-9०-९]+\.)\s+(.*)$/

function renderInline(text, keyPrefix) {
  const nodes = []
  let cursor = 0
  let match
  inlinePattern.lastIndex = 0

  while ((match = inlinePattern.exec(text))) {
    if (match.index > cursor) nodes.push(text.slice(cursor, match.index))
    if (match[1]) {
      nodes.push(<a href={match[2]} key={`${keyPrefix}-${match.index}`} target="_blank" rel="noopener noreferrer">{match[1]}</a>)
    } else if (match[3]) {
      nodes.push(<strong key={`${keyPrefix}-${match.index}`}>{match[3]}</strong>)
    } else {
      nodes.push(<code key={`${keyPrefix}-${match.index}`}>{match[4]}</code>)
    }
    cursor = inlinePattern.lastIndex
  }

  if (cursor < text.length) nodes.push(text.slice(cursor))
  return nodes
}

function isTableRow(line) {
  return tableRowPattern.test(line)
}

function ArticleMarkdown({ markdown }) {
  const lines = markdown.replace(/\r\n/g, '\n').split('\n')
  const blocks = []
  let index = 0

  while (index < lines.length) {
    const line = lines[index].trim()
    if (!line) {
      index += 1
      continue
    }

    const heading = line.match(/^(#{1,6})\s+(.+)$/)
    if (heading) {
      const Heading = `h${Math.min(heading[1].length, 6)}`
      blocks.push(<Heading key={`heading-${index}`}>{renderInline(heading[2], `heading-${index}`)}</Heading>)
      index += 1
      continue
    }

    if (/^(---+|\*\*\*+|___+)$/.test(line)) {
      blocks.push(<hr key={`rule-${index}`} />)
      index += 1
      continue
    }

    if (isTableRow(line)) {
      const rows = []
      while (index < lines.length) {
        if (!lines[index].trim()) {
          let nextRow = index + 1
          while (nextRow < lines.length && !lines[nextRow].trim()) nextRow += 1
          if (!isTableRow(lines[nextRow] || '')) break
          index = nextRow
        }
        const row = lines[index].trim().match(tableRowPattern)
        if (!row) break
        rows.push([row[1].trim(), row[2].trim()])
        index += 1
      }
      if (rows.length > 1) {
        blocks.push(
          <div className="water-camper-table-wrap" key={`table-${index}`}>
            <table>
              <tbody>
                {rows.map((row, rowIndex) => {
                  const Cell = rowIndex === 0 ? 'th' : 'td'
                  return <tr key={`row-${rowIndex}`}>{row.map((cell, cellIndex) => <Cell key={`cell-${cellIndex}`}>{renderInline(cell, `table-${index}-${rowIndex}-${cellIndex}`)}</Cell>)}</tr>
                })}
              </tbody>
            </table>
          </div>
        )
      } else {
        blocks.push(<p key={`paragraph-${index}`}>{renderInline(line, `paragraph-${index}`)}</p>)
      }
      continue
    }

    const firstListItem = line.match(listItemPattern)
    if (firstListItem) {
      const ordered = /^[0-9०-९]+\.$/.test(firstListItem[2])
      const List = ordered ? 'ol' : 'ul'
      const items = []
      while (index < lines.length) {
        const item = lines[index].trim().match(listItemPattern)
        if (!item || (/^[0-9०-९]+\.$/.test(item[2])) !== ordered) break
        items.push(item[3])
        index += 1
      }
      blocks.push(<List key={`list-${index}`}>{items.map((item, itemIndex) => <li key={`item-${itemIndex}`}>{renderInline(item, `list-${index}-${itemIndex}`)}</li>)}</List>)
      continue
    }

    const paragraph = [line]
    index += 1
    while (index < lines.length && lines[index].trim()) {
      const nextLine = lines[index].trim()
      if (/^(#{1,6})\s+/.test(nextLine) || /^(---+|\*\*\*+|___+)$/.test(nextLine) || listItemPattern.test(nextLine) || isTableRow(nextLine)) break
      paragraph.push(nextLine)
      index += 1
    }
    blocks.push(<p key={`paragraph-${index}`}>{renderInline(paragraph.join(' '), `paragraph-${index}`)}</p>)
  }

  return <div className="reference-rich-content water-camper-article-content">{blocks}</div>
}

export default function StartupStoryCamperArticle() {
  return (
    <ArticleDetailLayout
      header={<ArticleHeader
        title={WATER_CAMPER_ARTICLE.title}
        category={WATER_CAMPER_ARTICLE.category}
        subtitle="EXPRESS उद्योजक | Manufacturing Business Guide | Maharashtra, India"
        authorName={WATER_CAMPER_ARTICLE.author}
        readingTime="१२ मि."
        breadcrumbParent="स्टार्टअप Story"
        breadcrumbParentLink="/category/startup-story"
      />}
      variant="article"
      image={WATER_CAMPER_ARTICLE.image}
      imageAlt={WATER_CAMPER_ARTICLE.title}
      isPreview
    >
      <ArticleMarkdown markdown={articleBody} />
    </ArticleDetailLayout>
  )
}
