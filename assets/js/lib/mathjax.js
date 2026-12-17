const params = window.config.mathjax || {}

// Concrete Mathematics pairing:
// - Variables, Greek letters, digits: Neo Euler (mathjax-euler extension)
// - \text{}, operators (\max, \ln, \sin, \operatorname{...}), and \mathrm{...}: Computer Modern Concrete
const concreteFontFamily = 'Computer Modern Concrete, Noto Serif SC, Source Han Serif SC, Songti SC, STSong, SimSun, serif'

const hasCJK = (text) => /[\u3400-\u9FFF\uF900-\uFAFF]/.test(text)

const isAsciiOperatorWord = (text) =>
  /[A-Za-z]/.test(text) && /^[A-Za-z0-9\s\u00A0\u2000-\u200A.\-']+$/.test(text)

const applyConcreteOperators = (root) => {
  if (!root || typeof root.walkTree !== 'function') return
  root.walkTree((node) => {
    if (!node.isToken || !node.attributes) return
    if (node.attributes.getExplicit('fontfamily') != null) return

    const isMo = node.isKind('mo')
    const isMi = node.isKind('mi')
    if (!isMo && !isMi) return

    const text = typeof node.getText === 'function' ? node.getText() : ''
    if (!isAsciiOperatorWord(text)) return

    const variant = node.attributes.get('mathvariant')
    const hasOpClass = node.texClass === 1 || (node.parent?.texClass === 1 && text.length > 1)
    const isOperator = (isMo || hasOpClass) && (variant === 'normal' || variant === 'bold' || variant === 'bold-italic')
    const isExplicitRoman = isMi && variant === 'normal'

    if (!isOperator && !isExplicitRoman) return

    const isBold = variant === 'bold' || variant === 'bold-italic'
    node.attributes.unset('mathvariant')
    node.attributes.set('fontfamily', concreteFontFamily)
    node.attributes.set('fontweight', isBold ? 'bold' : 'normal')
    node.attributes.set('fontstyle', 'normal')
  })
}

const waitForConcreteFonts = () => {
  if (!document.fonts?.load) return Promise.resolve()
  const loadFonts = Promise.allSettled([
    document.fonts.load('400 16px "Computer Modern Concrete"'),
    document.fonts.load('700 16px "Computer Modern Concrete"'),
    document.fonts.load('italic 400 16px "Computer Modern Concrete"'),
  ])
  const timeout = new Promise((resolve) => window.setTimeout(resolve, 2000))
  return Promise.race([loadFonts, timeout])
}

const output = {
  font: 'mathjax-newcm',
  mtextInheritFont: false,
  mtextFont: concreteFontFamily,
  unknownFamily: concreteFontFamily,
  ...params.output,
}

output.fontExtensions = Array.from(new Set([
  'mathjax-euler',
  ...(params.output?.fontExtensions || []),
]))

/**
 * Load MathJax script dynamically
 */
function loadMathJax() {
  const script = document.createElement('script')
  script.src = params.cdn || 'https://cdn.jsdelivr.net/npm/mathjax@4/tex-mml-chtml-nofont.js'
  script.async = true
  document.head.appendChild(script)
}

/**
 * Configuring MathJax
 * https://docs.mathjax.org/en/latest/options/index.html
 */
window.MathJax = {
  output,
  chtml: {
    ...params.chtml,
  },
  svg: {
    ...params.svg,
  },
  tex: {
    displayMath: [['\\[', '\\]'], ['$$', '$$']],
    inlineMath: [['\\(', '\\)'], ['$', '$']],
    packages: {
      ...params.packages,
    },
    // custom macros
    macros: {
      // make \KaTeX command work in MathJax
      KaTeX: '{K\\kern-.325em\\raise.21em{\\scriptstyle{A}}\\kern-.17em\\TeX}',
      ...params.macros,
    },
    ...params.tex,
  },
  loader: {
    ...params.loader,
    failed: function (error) {
      console.error(`MathJax(${error.package || '?'}): ${error.message}`);
    },
  },
  startup: {
    ...params.startup,
    ready() {
      MathJax.startup.defaultReady()
      const outputJax = MathJax.startup.output
      if (outputJax?.name === 'CHTML' && typeof outputJax.unknownText === 'function') {
        const origUnknownText = outputJax.unknownText.bind(outputJax)
        // Concrete Roman already shares TeX's x-height (~0.431em), so keep it at
        // 100% math-em (matching Neo Euler 1:1) instead of MathJax's 100/scale
        // shrink for large-x-height system fonts, and avoid locking a stale width.
        outputJax.unknownText = function (text, variant, width = null) {
          if (variant === '-explicitFont' && !hasCJK(text)) {
            return this.html('mjx-utext', { variant }, [this.text(text)])
          }
          return origUnknownText(text, variant, width)
        }
      }
    },
    pageReady() {
      return waitForConcreteFonts().then(() => MathJax.startup.defaultPageReady())
    },
  },
  options: {
    processHtmlClass: 'content',
    ...params.options,
    renderActions: {
      ...params.options?.renderActions,
      concreteOperators: [
        35,
        (doc) => {
          for (const math of doc.math) {
            applyConcreteOperators(math.root)
          }
        },
        (math) => {
          applyConcreteOperators(math.root)
        },
      ],
    },
  }
}

loadMathJax()
