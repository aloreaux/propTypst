#import "template.typ": *

#set heading(numbering: none)

#show heading.where(level: 1): it => [
    #set align(right)
    #set text(font: "Concourse C2", weight: "regular", size: 24pt)
    #block(it.body)
]

= Summary

#v(1fr)

#context {
  for data in summary-state.get() {
    let name = data.heading

    text(size: 18pt)[*#name*]
    v(0.15em)
    if data.mode == "items" {
      for item in data.items {
        list(indent: 1em, eval(item, mode: "markup"))
      }
    } else {
      h(1.5em)
      eval(data.paragraph, mode: "markup")
      v(1em)
    }
  }
}
#v(1fr)

#pagebreak()
