const router = require('express').Router()

const base = '/mvp/add-contact-details-2'

// Contact details as the account gives them. Invented.
const contact = {
  name: 'Kelvin Simpson',
  email: 'kelvin.simpson@nhs.net',
  phone: '0161 276 1234',
  jobTitle: 'Regional Manager'
}

router.use((req, res, next) => {
  res.locals.prototypeVersion = 'current'
  res.locals.currentPath = req.path
  res.locals.contact = contact
  next()
})

// Adds the user as a contact. Manchester is not one of the 3 trusts already
// listed, so the device page then counts 1 more trust and 1 more person.
router.post('/confirm', (req, res) => {
  req.session.data.opt2ContactAdded = true
  res.redirect(base + '/done')
})

// Removes the user as a contact, so the counts go back to 3. The device
// page shows a success banner once, then the flag is cleared.
router.post('/remove', (req, res) => {
  req.session.data.opt2ContactAdded = false
  req.session.data.opt2ContactRemoved = true
  res.redirect(base + '/branded-device')
})

router.get('/branded-device', (req, res, next) => {
  res.locals.contactRemoved = req.session.data.opt2ContactRemoved
  delete req.session.data.opt2ContactRemoved
  next()
})

module.exports = router
