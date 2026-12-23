const router = require('express').Router();
const store = require('../data/store');
const { broadcast } = require('../services/events');
const { cleanText } = require('../utils/validate');
const HttpError = require('../utils/httpError');

const KINDS = ['need', 'offer'];
const TYPES = ['Boat', 'Food and water', 'Medical', 'Shelter', 'Transport', 'Volunteers'];

// GET /api/aid: all posts, newest first. Open requests carry a suggested match if an open offer of the same type exists.
router.get('/', async (req, res) => {
  const posts = await store.listAid();
  const openOffers = posts.filter(p => p.kind === 'offer' && p.status === 'open');

  res.json(posts.map(post => {
    if (post.kind !== 'need' || post.status !== 'open') return post;
    const offer = openOffers.find(o => o.type === post.type);
    return { ...post, suggestedMatch: offer ? { id: offer.id, name: offer.name, text: offer.text } : null };
  }));
});

// POST /api/aid: ask for help or offer it
router.post('/', async (req, res) => {
  const body = req.body ?? {};
  const text = cleanText(body.text, 160);

  if (!KINDS.includes(body.kind)) throw new HttpError(400, 'Choose whether you need help or are offering it.');
  if (!TYPES.includes(body.type)) throw new HttpError(400, 'Choose a type of help.');
  if (!text) throw new HttpError(400, 'Add a few words about what you need or offer.');

  const post = await store.addAid({
    kind: body.kind,
    type: body.type,
    text,
    name: cleanText(body.name, 30) || 'A neighbour',
    place: cleanText(body.place, 40) || 'Taman Sri Muda'
  });

  broadcast('aid');
  res.status(201).json(post);
});

// POST /api/aid/:id/respond: answer a request or take up an offer
router.post('/:id/respond', async (req, res) => {
  const post = await store.getAid(req.params.id);
  if (!post) throw new HttpError(404, 'This post no longer exists.');
  if (post.status !== 'open') throw new HttpError(409, 'Someone has already responded to this post.');

  const updated = await store.updateAid(post.id, {
    status: 'matched',
    matchedWith: cleanText(req.body?.name, 30) || 'a neighbour'
  });

  broadcast('aid');
  res.json(updated);
});

// POST /api/aid/:id/connect: match a request with an offer
router.post('/:id/connect', async (req, res) => {
  const need = await store.getAid(req.params.id);
  const offer = await store.getAid(req.body?.offerId);

  if (!need || !offer) throw new HttpError(404, 'One of these posts no longer exists.');
  if (need.kind !== 'need' || offer.kind !== 'offer' || need.type !== offer.type) throw new HttpError(400, 'These posts cannot be matched.');
  if (need.status !== 'open' || offer.status !== 'open') throw new HttpError(409, 'One of these posts has already been matched.');

  const [updatedNeed, updatedOffer] = await Promise.all([
    store.updateAid(need.id, { status: 'matched', matchedWith: offer.name }),
    store.updateAid(offer.id, { status: 'matched', matchedWith: need.name })
  ]);

  broadcast('aid');
  res.json({ need: updatedNeed, offer: updatedOffer });
});

module.exports = router;
