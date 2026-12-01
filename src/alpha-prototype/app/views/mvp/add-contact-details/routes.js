const router = require('express').Router()

const base = '/mvp/add-contact-details'

// The signed-in user, as their NHS account would give them. CIS2 can return
// more than 1 trust; for now the first is used. A trust picker comes later.
const user = {
  id: 'kelvin-simpson',
  name: 'Kelvin Simpson',
  email: 'kelvin.simpson@nhs.net',
  trusts: [
    { ref: 'R0A', name: 'Manchester University NHS Foundation Trust' }
  ]
}

const device = { id: 'insuflow-pro', name: 'InsuFlow Pro' }

// Details from the account, confirmed 1 per page in this order. "No"
// reveals a field to correct the value for these contact details only.
const confirmPages = {
  name: {
    question: 'Is your name ' + user.name + '?',
    value: user.name,
    label: 'Your name',
    inputType: 'text',
    autocomplete: 'name',
    selectError: 'Select yes if your name is ' + user.name,
    emptyError: 'Enter your name',
    back: '/mvp/index',
    next: '/confirm-email'
  },
  email: {
    question: 'Is your email address ' + user.email + '?',
    value: user.email,
    label: 'Your email address',
    inputType: 'email',
    autocomplete: 'email',
    selectError: 'Select yes if your email address is ' + user.email,
    emptyError: 'Enter your email address',
    formatError: 'Enter an email address in the correct format, like name@nhs.net',
    back: base + '/confirm-name',
    next: '/confirm-trust'
  },
  trust: {
    question: 'Is your trust ' + user.trusts[0].name + '?',
    value: user.trusts[0].name,
    label: 'Your trust',
    inputType: 'text',
    autocomplete: 'organization',
    selectError: 'Select yes if your trust is ' + user.trusts[0].name,
    emptyError: 'Enter your trust',
    back: base + '/confirm-email',
    next: '/job-title'
  }
}

const cap = s => s.charAt(0).toUpperCase() + s.slice(1)

// The detail as confirmed: the account value, or the corrected one
function confirmed (data, field) {
  const key = cap(field)
  if (data['mvpConfirm' + key] === 'no') return data['mvpCorrect' + key]
  return confirmPages[field].value
}

router.use((req, res, next) => {
  res.locals.prototypeVersion = 'current'
  res.locals.currentPath = req.path
  res.locals.user = user
  res.locals.device = device
  res.locals.change = req.query.change === 'true'

  const data = req.session.data
  res.locals.contactDetails = {
    name: confirmed(data, 'name'),
    email: confirmed(data, 'email'),
    trust: confirmed(data, 'trust')
  }
  next()
})

function renderConfirm (req, res, field, errors) {
  const key = cap(field)
  res.render('mvp/add-contact-details/confirm', {
    field,
    page: confirmPages[field],
    answerName: 'mvpConfirm' + key,
    correctName: 'mvpCorrect' + key,
    errors
  })
}

router.get('/confirm-:field', (req, res, next) => {
  if (!confirmPages[req.params.field]) return next()
  renderConfirm(req, res, req.params.field)
})

// Answers are stored by the kit's autoStoreData before these run.

router.post('/confirm-:field', (req, res, next) => {
  const field = req.params.field
  const page = confirmPages[field]
  if (!page) return next()

  const key = cap(field)
  const data = req.session.data
  const answer = data['mvpConfirm' + key]
  const corrected = (data['mvpCorrect' + key] || '').trim()

  if (answer !== 'yes' && answer !== 'no') {
    return renderConfirm(req, res, field, { answer: page.selectError })
  }
  if (answer === 'no' && !corrected) {
    return renderConfirm(req, res, field, { correct: page.emptyError })
  }
  if (answer === 'no' && field === 'email' && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(corrected)) {
    return renderConfirm(req, res, field, { correct: page.formatError })
  }

  res.redirect(base + (res.locals.change ? '/check-details' : page.next))
})

router.post('/job-title', (req, res) => {
  const jobTitle = (req.session.data.mvpContactJobTitle || '').trim()

  if (!jobTitle) {
    return res.render('mvp/add-contact-details/job-title', {
      errors: { jobTitle: 'Enter your job title' }
    })
  }

  res.redirect(base + (res.locals.change ? '/check-details' : '/phone-number'))
})

router.post('/phone-number', (req, res) => {
  res.redirect(base + '/check-details')
})

// Saves the contact with the user ID and a trust ref, not just the user ID,
// since a user may belong to more than 1 trust. A typed trust has no ref
// until it is matched to trust data.
router.post('/check-details', (req, res) => {
  const data = req.session.data
  const details = res.locals.contactDetails
  const trustTyped = data.mvpConfirmTrust === 'no'

  data.mvpContactDetails = data.mvpContactDetails || []
  data.mvpContactDetails.push({
    userId: user.id,
    trustRef: trustTyped ? null : user.trusts[0].ref,
    trustText: trustTyped ? details.trust : null,
    brandedDeviceId: device.id,
    name: details.name,
    email: details.email,
    jobTitle: data.mvpContactJobTitle,
    phone: data.mvpContactPhone || null
  })
  res.redirect(base + '/contact-details-added')
})

module.exports = router
