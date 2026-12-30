import { describe, expect, it } from 'vitest';

// GHSA-wp8c-jm64-5g84: exercise jsdom's actual parser with bounded local text.
// No scripts, resources, provider requests or member content are involved.
describe('HTML parser security regression', () => {
  it.each(['\uDC00\uDC00', '\uDC00\uDFFF', '\uDFFF\uDFFF'])(
    'parses consecutive low surrogates without crashing (%j)', text => {
      const document = new DOMParser().parseFromString(`<p>${text}</p>`, 'text/html');
      expect(document.querySelector('p')?.textContent).toBe(text);

      const fragment = document.createElement('div');
      fragment.innerHTML = `<span>${text}</span>`;
      expect(fragment.querySelector('span')?.textContent).toBe(text);
    },
  );

  it('preserves ordinary markup, astral characters and entity decoding', () => {
    const document = new DOMParser().parseFromString(
      '<p title="A &amp; B">Hello &#x1F60A; &lt;test&gt; &copy;</p>', 'text/html',
    );
    expect(document.querySelector('p')?.getAttribute('title')).toBe('A & B');
    expect(document.querySelector('p')?.textContent).toBe('Hello 😊 <test> ©');
  });
});
