import assert from 'node:assert/strict'
import test from 'node:test'
import { parseYouTubeVideoId } from './tissuePaperVideos.js'

const videoId = 'abc123def45'

test('parses supported YouTube URL formats', () => {
  assert.equal(parseYouTubeVideoId(`https://www.youtube.com/watch?v=${videoId}&feature=share`), videoId)
  assert.equal(parseYouTubeVideoId(`https://youtu.be/${videoId}?si=share`), videoId)
  assert.equal(parseYouTubeVideoId(`https://m.youtube.com/shorts/${videoId}`), videoId)
  assert.equal(parseYouTubeVideoId(`https://www.youtube-nocookie.com/embed/${videoId}`), videoId)
})

test('rejects malformed, insecure and lookalike YouTube URLs', () => {
  assert.equal(parseYouTubeVideoId('not a url'), null)
  assert.equal(parseYouTubeVideoId(`http://youtu.be/${videoId}`), null)
  assert.equal(parseYouTubeVideoId(`https://youtube.com.evil.example/watch?v=${videoId}`), null)
  assert.equal(parseYouTubeVideoId('https://www.youtube.com/watch?v=too-short'), null)
  assert.equal(parseYouTubeVideoId('javascript:alert(1)'), null)
})
