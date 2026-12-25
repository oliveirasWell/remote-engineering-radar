import { renderToStaticMarkup } from 'react-dom/server';
import { JsonLd } from './JsonLd';

const DATA = {
  '@type': 'JobPosting',
  title: '</script><script>alert(1)</script>',
};

it('keeps listing text from closing the script element', () => {
  const html = renderToStaticMarkup(<JsonLd data={DATA} />);

  expect(html.match(/</g)).toHaveLength(2);
  expect(
    JSON.parse(html.replace(/^<script[^>]*>/, '').replace('</script>', '')),
  ).toStrictEqual(DATA);
});
