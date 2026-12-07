import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const books = readFileSync(join(root, 'books', 'index.html'), 'utf8');
const home = readFileSync(join(root, 'index.html'), 'utf8');

const novemberBooks = [
  {
    title: '사업의 철학',
    author: '마이클 거버',
    round: '11번째 도서',
    slug: 'business-philosophy',
    image: '11-business-philosophy.jpg',
  },
  {
    title: '검색은 끝났다',
    author: '주민관 · 한종림 · 김진용',
    round: '12번째 도서',
    slug: 'search-is-over-aeo-geo',
    image: '12-search-is-over-aeo-geo.jpg',
  },
];

test('11월 선정도서는 목록·홈·상세에서 같은 핵심 정보를 사용한다', () => {
  assert.match(books, /id="november-2026"/);
  assert.match(books, /2026년 11월 선정도서/);

  for (const book of novemberBooks) {
    const detail = readFileSync(join(root, 'books', book.slug, 'index.html'), 'utf8');
    for (const source of [books, detail]) {
      assert.ok(source.includes(book.title), `${book.title} 제목 누락`);
      assert.ok(source.includes(book.author), `${book.title} 저자 누락`);
      assert.ok(source.includes(book.round), `${book.title} 회차 누락`);
      assert.ok(source.includes(book.image), `${book.title} 표지 누락`);
    }
    assert.ok(existsSync(join(root, 'uploads', book.image)), `${book.image} 파일 누락`);
    assert.match(detail, /모임 일정은 추후 공지됩니다\./);
    assert.doesNotMatch(detail, /yes24\.com|교보문고|aladin\.co\.kr/i);
  }
});

test('11월 표지는 자르지 않고 표시하고 상세 링크를 유지한다', () => {
  assert.match(books, /11-business-philosophy\.jpg[^>]+object-fit: contain/);
  assert.match(books, /12-search-is-over-aeo-geo\.jpg[^>]+object-fit: contain/);
  assert.match(home, /latest-book-cover img \{[^}]+object-fit: contain/s);
  assert.match(books, /href="\/books\/business-philosophy"/);
  assert.match(books, /href="\/books\/search-is-over-aeo-geo"/);
});

test('11월 질문은 책의 직접 인용이 아닌 독서클럽 질문으로 표시한다', () => {
  for (const book of novemberBooks) {
    const detail = readFileSync(join(root, 'books', book.slug, 'index.html'), 'utf8');
    assert.match(detail, /책의 직접 인용이 아니라/);
    assert.equal((detail.match(/question-number/g) || []).length, 3);
  }
});

const decemberBooks = [
  { title: 'OKR', author: '존 도어', round: '13번째 도서', slug: 'okr-john-doerr', image: '13-okr-john-doerr.jpg' },
  { title: '브랜드, AI의 언어로 말하라', author: '박세용', round: '14번째 도서', slug: 'brand-ai-language', image: '14-brand-ai-language.jpg' },
];

test('12월 선정도서는 최신 선정으로 목록·홈·상세에 같은 핵심 정보를 사용한다', () => {
  assert.match(books, /<section id="december-2026"[^>]*>\s*<span id="current-books"/);
  assert.match(home, /2026년 12월 선정도서/);
  assert.match(home, /href="\/books#december-2026"/);
  for (const book of decemberBooks) {
    const detail = readFileSync(join(root, 'books', book.slug, 'index.html'), 'utf8');
    for (const source of [books, home, detail]) {
      assert.ok(source.includes(book.title), `${book.title} 제목 누락`);
      assert.ok(source.includes(book.author), `${book.title} 저자 누락`);
      assert.ok(source.includes(book.round), `${book.title} 회차 누락`);
      assert.ok(source.includes(book.image), `${book.title} 표지 누락`);
    }
    assert.ok(existsSync(join(root, 'uploads', book.image)), `${book.image} 파일 누락`);
    assert.ok(books.includes(`href="/books/${book.slug}"`), `${book.slug} 링크 누락`);
    assert.match(detail, /모임 일정은 추후 공지됩니다\./);
    assert.match(detail, /책의 직접 인용이 아니라/);
    assert.equal((detail.match(/question-number/g) || []).length, 3);
    assert.ok(detail.includes(`rel="canonical" href="https://aibookclub.kr/books/${book.slug}"`));
    assert.doesNotMatch(detail, /yes24\.com|교보문고|aladin\.co\.kr|business-philosophy/i);
  }
});