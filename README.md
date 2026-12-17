# LA's blog

Personal notes on Mathematics, Machine Learning, Computer Vision, and research papers.

- **Site:** https://la-syh.blog
- **Theme:** [Hugo](https://gohugo.io/) + [FixIt](https://fixit.lruihao.cn/)
- **Math Typography:** MathJax v4 with *Concrete Mathematics* styling (Computer Modern Concrete + Neo Euler)

## Local Development

```bash
# Start local preview server (including drafts)
hugo server -D --disableFastRender

# Build production site
hugo --gc --minify
```

## Structure

- `content/posts/` — Course & math notes
- `content/papers/` — Paper reading notes
- `assets/scss/` — Custom typography, math admonitions, and sidenote/figure styles
- `assets/js/lib/mathjax.js` — MathJax v4 + Concrete/Euler font configuration
- `layouts/shortcodes/` — Custom shortcodes (`example`, `sidenote`, `figure`, `figref`, etc.)

## License

- Site configuration & custom code: see [LICENSE](LICENSE).
- Blog posts & notes: [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/).
