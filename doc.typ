#import "/templates/template.typ": *
#set page("us-letter")
#let proposal = json(bytes(sys.inputs.proposal))

#let meta = proposal.meta
#let customer = proposal.customer
#let branding = proposal.branding
#let contracts = proposal.contracts
#let sections = proposal.sections

#setup(
  title: meta.title,
  author: meta.author,
  proposal: meta.proposalNumber,
  customer: customer.name,
  address: customer.address.street,
  city: customer.address.city,
  state: customer.address.state,
  zip: customer.address.zip,
  ext: customer.phone.extension,
  cell: customer.phone.cell,
  cat: branding.coverImage.category,
)

#makecover(
  imgpath: branding.coverImage.path,
)

#include "/templates/corporate.typ"
#if (meta.quote) {
  include "/templates/quote.typ"
}

#show: conf.with(
  cornerimgpath: branding.cornerImage,
  equip: sections.equipment.groups,
  summary: sections.summary.blocks,
  invest: sections.investment.groups,
  lump: sections.lumpSum.enabled,
  off52Bool: contracts.off52,
  fac126Bool: contracts.fac126,
  gsa71Bool: contracts.gsa71,
  gsa84Bool: contracts.gsa84,
  mhecBool: contracts.mhec,
  nyBool: contracts.ny,
)
#include "/templates/cover.typ"

#if (sections.summary.enabled) {
  include "/templates/summary.typ"
  //context{summary-state.get()}
}

#outline(title: [Contents #v(2em)])
#pagebreak()

#if (sections.equipment.enabled) {
  include "/templates/equipment.typ"
  //context{equip-state.get()}
}


//#context{invest-state.get()}
#include "/templates/investprof.typ"

#include "/templates/custaccept.typ"

#if (sections.schedOfValues.enabled) {
  //include "/templates/sov.typ"
}

#include "/templates/terms.typ"

#include "/templates/contract.typ"

#if (sections.service.enabled) {
  service(
    quantity: sections.service.carriageCount,
    carriage: sections.service.costPerCarriage,
  )
  include "/templates/service.typ"
}

= Appendix
