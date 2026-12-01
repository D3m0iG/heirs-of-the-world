/* Heirs of the World AI: reserve stories (Beta 0.10.0).

   Hand-written story patterns used (1) by the built-in demo provider, which answers the way a model would, and (2) whenever the real
   provider cannot be reached or its monthly limit is spent, so the game never waits on the network.
   A pattern is written once and told with the words of the age it happens in ([actor], [goods] and the like are filled from WORDS).
   What comes out has exactly the shape a model must return, and it goes through the same validator: nothing here is trusted either.
   {name}, {house}, {spouse}, {place}, {country}, {rival} and {person} are left for the engine to fill in when the event is shown. */
(function (root) {
  'use strict';
  var H = root.Heirs;

  var BANDS = [
    { id: 'old', from: 0, to: 1499 }, { id: 'early', from: 1500, to: 1799 }, { id: 'industrial', from: 1800, to: 1949 },
    { id: 'modern', from: 1950, to: 2049 }, { id: 'future', from: 2050, to: 9999 }
  ];
  var WORDS = {
    actor: { old: ['wool merchant', 'salt carrier', 'pedlar'], early: ['cloth factor', 'spice dealer', 'book dealer'], industrial: ['coal agent', 'machine salesman', 'timber dealer'],
      modern: ['appliance dealer', 'freight broker', 'wholesale buyer'], future: ['energy broker', 'component trader', 'freight coordinator'] },
    goods: { old: ['wool', 'salt', 'iron tools'], early: ['cloth', 'sugar', 'bound ledgers'], industrial: ['machine parts', 'coal', 'cotton thread'],
      modern: ['tinned food', 'spare parts', 'kitchen goods'], future: ['battery cells', 'printed components', 'sensor kits'] },
    vehicle: { old: ['cart'], early: ['wagon'], industrial: ['goods wagon'], modern: ['delivery van'], future: ['cargo crawler'] },
    official: { old: ['reeve', 'steward'], early: ['magistrate', 'tax assessor'], industrial: ['inspector', 'district clerk'], modern: ['council officer', 'tax inspector'], future: ['district auditor', 'compliance officer'] },
    scholar: { old: ['travelling friar', 'wandering scribe'], early: ['university master', 'natural philosopher'], industrial: ['engineer', 'schoolmaster'], modern: ['researcher', 'lecturer'], future: ['systems architect', 'research fellow'] },
    healer: { old: ['herb-woman', 'bone-setter'], early: ['barber-surgeon', 'apothecary'], industrial: ['district doctor', 'dispensary nurse'], modern: ['clinic doctor', 'district nurse'], future: ['medical technician', 'clinic doctor'] },
    gathering: { old: ['fair', 'feast day'], early: ['market fair', 'assembly'], industrial: ['exhibition', 'works outing'], modern: ['trade show', 'street party'], future: ['open forum', 'district festival'] },
    record: { old: ['parchment roll', 'sealed chest'], early: ['old ledger', 'bundle of letters'], industrial: ['account book', 'deed box'], modern: ['box of files', 'old notebook'], future: ['archived data core', 'sealed records case'] },
    worker: { old: ['journeyman', 'ploughman'], early: ['journeyman', 'clerk'], industrial: ['foreman', 'fitter'], modern: ['technician', 'bookkeeper'], future: ['maintenance specialist', 'process technician'] },
    device: { old: ['geared mill wheel', 'new kind of loom'], early: ['pendulum clock', 'improved pump'], industrial: ['steam pump', 'sewing machine'], modern: ['washing machine', 'calculating machine'], future: ['home fabricator', 'autonomous harvester'] },
    duty: { old: ['the lord\'s muster', 'the bridge repair levy'], early: ['the militia roll', 'the harbour watch'], industrial: ['the volunteer reserve', 'the relief committee'], modern: ['the civil defence roster', 'the jury list'], future: ['the emergency response roster', 'the civic service draw'] },
    trouble: { old: ['storm', 'spring flood'], early: ['gale', 'hard frost'], industrial: ['storm', 'flood'], modern: ['storm', 'burst water main'], future: ['storm', 'power grid failure'] }
  };
  var G = 'gain', L = 'loss';
  function e(what, dir, size) { return { what: what, dir: dir, size: size }; }

  /* from/to: development years in which the pattern makes sense at all. tall: left out when the player asks for a strictly historical tone. */
  var PATTERNS = [
    { id: 'stranded', kind: 'encounter', art: 'trade', title: 'The stranded [actor]',
      text: 'On the road outside {place} you come upon [an actor] beside a broken [vehicle], with a load of [goods] that must reach market before nightfall. There is a reward for anyone who helps.',
      options: [
        { label: 'Help carry the load', effects: [e('gold', G, 'small'), e('prestige', G, 'small')], text: 'You hauled the [goods] to market and the [actor] paid you gladly' },
        { label: 'Bargain for a larger share', effects: [e('gold', G, 'medium')], risk: { chance: 0.35, effects: [e('prestige', L, 'small')], text: 'The [actor] called you a vulture in front of the whole market' }, text: 'You drove a hard bargain and the [actor] paid it' },
        { label: 'Buy part of the cargo', cost: 'medium', effects: [e('gold', G, 'large')], risk: { chance: 0.3, effects: [e('gold', G, 'small')], text: 'The [goods] were damper than they looked and sold poorly' }, text: 'You bought the [goods] cheaply and sold them well' },
        { label: 'Ride on', effects: [], text: 'You left the [actor] to the road' }] },
    { id: 'partner', kind: 'trade', art: 'trade', person: 'actor', title: 'A partner wanted',
      text: '{person}, [an actor] with more plans than coin, asks whether House {house} would put money into a venture in [goods]. The profit would be shared; so would the loss.',
      options: [
        { label: 'Put money in', cost: 'medium', effects: [e('gold', G, 'large'), e('bond', G, 'medium')], risk: { chance: 0.35, effects: [e('bond', L, 'small')], text: 'The venture in [goods] failed and the money was lost' }, text: 'The venture in [goods] paid back well', remember: 'House {house} once backed a venture of {person} in [goods]' },
        { label: 'Offer advice instead of gold', effects: [e('bond', G, 'small'), e('xp', G, 'small')], text: 'You gave {person} your counsel and learned something of the trade in return' },
        { label: 'Decline politely', effects: [], text: 'You wished {person} luck and kept your purse closed' }] },
    { id: 'tutor', kind: 'family', needs: { child: true }, title: 'A teacher for the children',
      text: '[A scholar] passing through {place} offers to teach your children for a season. Learning costs money, and the neighbours will notice either way.',
      options: [
        { label: 'Pay for the lessons', cost: 'small', effects: [e('prestige', G, 'small')], text: 'The children spent a season at their lessons', remember: 'The children of {name} were taught by [a scholar]' },
        { label: 'Offer bed and board instead', effects: [e('health', L, 'small'), e('prestige', G, 'small')], text: 'The [scholar] lodged with you and taught at your table, and it was a crowded season' },
        { label: 'Send the [scholar] on', effects: [], text: 'You thanked the [scholar] and kept the children at their chores' }] },
    { id: 'boundary', kind: 'personal', title: 'The boundary dispute',
      text: 'A neighbour claims that the boundary between your two holdings has been wrong for years, in your favour. The [official] is willing to hear both sides.',
      options: [
        { label: 'Pay for a proper hearing', cost: 'small', effects: [e('prestige', G, 'small')], text: 'The [official] heard the matter and found you in the right' },
        { label: 'Stand your ground', effects: [e('prestige', G, 'medium')], risk: { chance: 0.4, effects: [e('prestige', L, 'medium')], text: 'The quarrel turned ugly and the district took your neighbour\'s side' }, text: 'You gave no ground and the neighbour dropped the claim' },
        { label: 'Give up the strip', effects: [e('prestige', L, 'small')], text: 'You let the neighbour have the strip for the sake of peace' }] },
    { id: 'damage', kind: 'disaster', title: 'After the [trouble]',
      text: 'The [trouble] has left your roof and stores in a poor state. It can be mended properly now, patched and hoped for the best, or left to the kindness of neighbours.',
      options: [
        { label: 'Repair it properly', cost: 'medium', effects: [e('health', G, 'small')], text: 'You paid for proper repairs and slept dry' },
        { label: 'Patch it yourself', effects: [], risk: { chance: 0.4, effects: [e('gold', L, 'medium')], text: 'Your patching gave way and the stores were spoiled' }, text: 'Your patching held' },
        { label: 'Ask the neighbours for help', effects: [e('prestige', L, 'small')], text: 'The neighbours helped you mend the damage and will remember the favour' }] },
    { id: 'record', kind: 'discovery', title: 'The [record]',
      text: 'While clearing a store-room you find [a record] that belonged to a family long gone from {place}. It may be worth something to the right buyer, or to the people it names.',
      options: [
        { label: 'Sell it', effects: [e('gold', G, 'medium')], risk: { chance: 0.3, effects: [e('prestige', L, 'small')], text: 'The buyer told everyone where it came from, and people asked why you had sold it' }, text: 'You sold the [record] to a collector' },
        { label: 'Return it to their kin', effects: [e('prestige', G, 'medium')], text: 'You sought out the family\'s kin and gave the [record] back' },
        { label: 'Study it', effects: [e('xp', G, 'medium')], text: 'You spent the winter evenings studying the [record]' }] },
    { id: 'stranger', kind: 'encounter', art: 'illness', title: 'A sick traveller',
      text: 'A traveller collapses at your door in {place}, feverish and alone. The [healer] could be sent for, but someone would have to pay.',
      options: [
        { label: 'Take the traveller in', effects: [e('prestige', G, 'medium')], risk: { chance: 0.3, effects: [e('health', L, 'small'), e('prestige', G, 'small')], text: 'You nursed the traveller and caught the fever yourself' }, text: 'You nursed the traveller back to health' },
        { label: 'Pay the [healer]', cost: 'small', effects: [e('prestige', G, 'small')], text: 'You paid the [healer] to see to the traveller' },
        { label: 'Close the door', effects: [e('prestige', L, 'small')], text: 'You turned the traveller away, and it was noticed' }] },
    { id: 'slander', kind: 'work', title: 'Talk behind your back',
      text: 'Someone in your own line of work has been telling customers that your work is not what it was. Trade has not suffered yet.',
      options: [
        { label: 'Confront them in public', effects: [e('prestige', G, 'medium')], risk: { chance: 0.4, effects: [e('prestige', L, 'small')], text: 'You lost your temper and came off worse' }, text: 'You answered the talk in public and it stopped' },
        { label: 'Let your work answer', effects: [e('xp', G, 'small')], text: 'You said nothing and worked harder than ever' },
        { label: 'Stand the district a meal', cost: 'small', effects: [e('prestige', G, 'small')], text: 'You fed your customers well and the talk died down' }] },
    { id: 'levy', kind: 'politics', title: 'The [official] calls',
      text: 'The [official] of {place} has decided that households like yours have been paying too little, and presents a new assessment.',
      options: [
        { label: 'Pay what is asked', cost: 'small', effects: [e('prestige', G, 'small')], text: 'You paid the new assessment without complaint' },
        { label: 'Appeal against it', effects: [], risk: { chance: 0.45, effects: [e('gold', L, 'medium')], text: 'The appeal failed and costs were added to the bill' }, text: 'Your appeal was upheld and the assessment withdrawn' },
        { label: 'Plead hardship', effects: [e('prestige', L, 'small')], text: 'You pleaded hardship and were let off, with a look' }] },
    { id: 'overture', kind: 'personal', title: 'An invitation from House {rival}',
      text: 'House {rival} has sent an invitation to dine. Nobody in {place} can remember the last time that happened.',
      options: [
        { label: 'Accept graciously', effects: [e('rival', G, 'small')], text: 'You dined with House {rival} and parted on better terms' },
        { label: 'Propose a joint venture at table', cost: 'small', effects: [e('rival', G, 'small'), e('gold', G, 'medium')], risk: { chance: 0.35, effects: [e('rival', L, 'small')], text: 'House {rival} took the proposal as presumption' }, text: 'A small venture with House {rival} paid both houses' },
        { label: 'Send your regrets', effects: [e('rival', L, 'small'), e('prestige', G, 'small')], text: 'You declined, and House {rival} did not forget it' }] },
    { id: 'admirer', kind: 'proposal', art: 'marriage', needs: { spouse: false }, title: 'An admirer\'s gifts',
      text: 'Gifts have begun to arrive from an admirer who signs only with an initial. Keeping them means something; so does sending them back.',
      options: [
        { label: 'Keep the gifts', effects: [e('gold', G, 'small')], risk: { chance: 0.3, effects: [e('prestige', L, 'small')], text: 'The gifts were recognised and the gossip was not kind' }, text: 'You kept the gifts and said nothing' },
        { label: 'Send them back with thanks', effects: [e('prestige', G, 'small')], text: 'You returned the gifts with a courteous note' },
        { label: 'Ask openly who sent them', effects: [], text: 'You asked about the town, and the gifts stopped coming' }] },
    { id: 'patron', kind: 'personal', art: 'festival', title: 'The [gathering] needs a patron',
      text: 'The organisers of this year\'s [gathering] in {place} are short of money and of hands, and they have thought of House {house}.',
      options: [
        { label: 'Pay for it', cost: 'medium', effects: [e('prestige', G, 'large')], text: 'The [gathering] was held in the name of House {house}', remember: 'House {house} paid for the [gathering] in {place}' },
        { label: 'Lend your hands', effects: [e('health', L, 'small'), e('prestige', G, 'small')], text: 'You worked through the [gathering] and went home worn out' },
        { label: 'Wish them well', effects: [], text: 'You wished the organisers well and stayed at home' }] },
    { id: 'hire', kind: 'work', person: 'worker', title: 'A skilled hand looking for work',
      text: '{person}, [a worker] of some reputation, has left a former master on bad terms and asks for a place with you.',
      options: [
        { label: 'Take {person} on', cost: 'small', effects: [e('xp', G, 'medium'), e('bond', G, 'medium')], text: 'You took {person} on and learned a good deal from working side by side', remember: '{person} found work with House {house}' },
        { label: 'Offer a trial week', effects: [e('xp', G, 'small'), e('bond', G, 'small')], text: 'You gave {person} a week\'s trial and picked up a trick or two' },
        { label: 'Send {person} away', effects: [e('bond', L, 'small')], text: 'You told {person} there was no place here' }] },
    { id: 'wager', kind: 'personal', tall: true, title: 'A wager at the [gathering]',
      text: 'At the [gathering] a stranger offers a wager on a contest of strength, with odds that look generous. A small crowd is waiting for your answer.',
      options: [
        { label: 'Take the wager', cost: 'small', effects: [e('gold', G, 'medium')], risk: { chance: 0.5, effects: [], text: 'You lost the wager and the stranger pocketed your stake' }, text: 'You won the wager' },
        { label: 'Watch and learn', effects: [], text: 'You kept your money and watched others lose theirs' }] },
    { id: 'olddebt', kind: 'personal', title: 'An old debt',
      text: 'A stranger arrives in {place} with a faded note and claims that a forebear of House {house} died owing money to theirs.',
      options: [
        { label: 'Pay it', cost: 'small', effects: [e('prestige', G, 'small')], text: 'You paid the old debt and the house\'s name was the better for it' },
        { label: 'Demand proof', effects: [], risk: { chance: 0.35, effects: [e('prestige', L, 'small')], text: 'The proof was good, and you looked grasping for having doubted it' }, text: 'The note did not stand up and the stranger left' },
        { label: 'Refuse outright', effects: [e('prestige', L, 'small')], text: 'You refused the claim and the stranger went about saying so' }] },
    { id: 'lecture', kind: 'discovery', person: 'scholar', title: 'A visitor with new ideas',
      text: '{person}, [a scholar], is speaking in {place} this week and looking for a host. Some say the ideas are sound; others say they are nonsense.',
      options: [
        { label: 'Host the visit', cost: 'small', effects: [e('prestige', G, 'small'), e('xp', G, 'small'), e('bond', G, 'medium')], text: 'You hosted {person} and half the district came to listen', remember: '{person} once lodged with House {house}' },
        { label: 'Go and listen', effects: [e('xp', G, 'small')], text: 'You went to hear {person} and came away thinking' },
        { label: 'Stay away', effects: [], text: 'You had better things to do than listen to {person}' }] },
    { id: 'sickness', kind: 'disaster', art: 'illness', title: 'Sickness in the district',
      text: 'A sickness is going from house to house in {place}. The [healer] is overwhelmed and asks for help; others are leaving until it passes.',
      options: [
        { label: 'Leave for a while', cost: 'medium', effects: [], text: 'You took the household away until the sickness had passed' },
        { label: 'Stay and take care', effects: [], risk: { chance: 0.3, effects: [e('health', L, 'medium')], text: 'The sickness reached your house too' }, text: 'You kept to yourselves and the sickness passed you by' },
        { label: 'Help the [healer]', effects: [e('prestige', G, 'medium')], risk: { chance: 0.4, effects: [e('health', L, 'medium'), e('prestige', G, 'small')], text: 'You helped the [healer] and fell ill yourself' }, text: 'You helped the [healer] through the worst of it' }] },
    { id: 'kin', kind: 'family', needs: { spouse: true }, title: 'Kin at the door',
      text: 'Relatives of {spouse} have arrived in {place} without warning and mean to stay a fortnight.',
      options: [
        { label: 'Welcome them in style', cost: 'small', effects: [e('prestige', G, 'small')], text: 'You entertained the kin of {spouse} handsomely' },
        { label: 'A plain welcome', effects: [], text: 'You gave the kin of {spouse} a plain and honest welcome' },
        { label: 'Put them to work', effects: [e('gold', G, 'small'), e('prestige', L, 'small')], text: 'You found work for the visitors, and {spouse} heard about it afterwards' }] },
    { id: 'mischief', kind: 'family', from: 1550, needs: { child: true }, title: 'A child with a gift',
      text: 'One of your children has been caught taking the household clock apart, and, more surprisingly, putting it back together.',
      options: [
        { label: 'Buy tools and encourage it', cost: 'small', effects: [e('prestige', G, 'small')], text: 'You bought the child proper tools', remember: 'A child of {name} showed a gift for mechanisms' },
        { label: 'A stern word', effects: [], text: 'You gave the child a stern word about other people\'s property' },
        { label: 'Laugh and let it be', effects: [e('health', G, 'small')], text: 'You laughed until your sides hurt, and felt the better for it' }] },
    { id: 'device', kind: 'discovery', title: 'The [device]',
      text: 'A demonstration of [a device] has set {place} talking. The maker is taking orders, and the first buyers will either lead the district or look like fools.',
      options: [
        { label: 'Order one', cost: 'medium', effects: [e('xp', G, 'large'), e('prestige', G, 'small')], risk: { chance: 0.3, effects: [e('prestige', L, 'small')], text: 'The [device] never worked properly and the district had its laugh' }, text: 'The [device] worked, and you learned how' },
        { label: 'Watch closely', effects: [e('xp', G, 'small')], text: 'You watched the [device] at work and asked a great many questions' },
        { label: 'Leave novelties to others', effects: [], text: 'You left the [device] to those with money to waste' }] },
    { id: 'fire', kind: 'disaster', title: 'Fire next door',
      text: 'Fire has broken out in a neighbour\'s workshop in {place}. People are running with buckets; others are dragging their own goods into the street.',
      options: [
        { label: 'Join the bucket line', effects: [e('prestige', G, 'medium')], risk: { chance: 0.25, effects: [e('health', L, 'small'), e('prestige', G, 'small')], text: 'You fought the fire and were burned for your trouble' }, text: 'You fought the fire until it was out' },
        { label: 'Save your own goods', effects: [], text: 'You saw to your own house first' },
        { label: 'Lend money to rebuild', cost: 'medium', effects: [e('prestige', G, 'medium')], text: 'You lent the neighbour money to rebuild', remember: 'A neighbour in {place} owes House {house} for help after a fire' }] },
    { id: 'duty', kind: 'politics', title: 'Called to serve',
      text: 'Your name has come up for [duty]. It means a season away from your own work, unless another way can be found.',
      options: [
        { label: 'Serve your turn', effects: [e('health', L, 'small'), e('prestige', G, 'medium')], text: 'You served your turn and were thanked for it' },
        { label: 'Pay for a substitute', cost: 'small', effects: [], text: 'You paid a substitute to serve in your place' },
        { label: 'Find a reason to be absent', effects: [], risk: { chance: 0.4, effects: [e('prestige', L, 'medium')], text: 'Your absence was noted and your name read out' }, text: 'Nobody noticed that you were not there' }] },
    { id: 'windfall', kind: 'family', title: 'A disputed windfall',
      text: 'A distant relation has died and left a sum with no clear instruction. Cousins you have never met believe a share is theirs.',
      options: [
        { label: 'Share it fairly', effects: [e('gold', G, 'small'), e('prestige', G, 'small')], text: 'You shared the windfall with the cousins' },
        { label: 'Claim the whole', effects: [e('gold', G, 'medium')], risk: { chance: 0.4, effects: [e('prestige', L, 'medium')], text: 'The cousins took the matter to law and your name suffered' }, text: 'You claimed the whole sum and the cousins gave way' },
        { label: 'Give it to the poor', effects: [e('prestige', G, 'medium')], text: 'You gave the windfall to the poor of {place}' }] },
    { id: 'tip', kind: 'encounter', tall: true, title: 'A stranger\'s tip',
      text: 'A stranger in {place} offers to sell you a piece of knowledge: where a quantity of [goods] can be had for almost nothing. It could be true.',
      options: [
        { label: 'Buy the tip', cost: 'small', effects: [e('gold', G, 'medium')], risk: { chance: 0.5, effects: [], text: 'The tip was worthless and the stranger was gone by morning' }, text: 'The tip was good and the [goods] sold well' },
        { label: 'Warn the [official]', effects: [e('prestige', G, 'small')], text: 'You told the [official] about the stranger' },
        { label: 'Walk away', effects: [], text: 'You left the stranger to find another listener' }] }
  ];

  function bandOf(dev) { for (var i = 0; i < BANDS.length; i++) if (dev >= BANDS[i].from && dev <= BANDS[i].to) return BANDS[i]; return BANDS[BANDS.length - 1]; }
  function article(w) { return (/^[aeiou]/i.test(w) ? 'an ' : 'a ') + w; }
  function cap(t) { return t.charAt(0).toUpperCase() + t.slice(1); }

  /* Tells one pattern in the words of an age. Returns a proposal in the provider format. */
  function tell(P, band, rnd, names) {
    var chosen = {};
    function word(k) { if (!chosen[k]) { var list = WORDS[k][band.id]; chosen[k] = list[Math.floor(rnd() * list.length)]; } return chosen[k]; }
    function say(t) {
      if (!t) return t;
      return t.replace(/\[(an? |An? )?([a-z]+)\]/g, function (m, art, k) { if (!WORDS[k]) return m; var w = word(k); return art ? (/^A/.test(art) ? cap(article(w)) : article(w)) : w; });
    }
    var ev = { title: say(P.title), text: say(P.text), kind: P.kind, from: Math.max(P.from || 0, band.from), to: Math.min(P.to || 9999, band.to) };
    ev.title = cap(ev.title);
    if (P.art) ev.art = P.art;
    if (P.needs && Object.keys(P.needs).length) ev.needs = JSON.parse(JSON.stringify(P.needs));
    if (P.person) ev.person = { name: names[Math.floor(rnd() * names.length)], role: word(P.person) };
    ev.options = P.options.map(function (o) {
      var x = { label: say(o.label), effects: JSON.parse(JSON.stringify(o.effects)), text: say(o.text) };
      if (o.cost) x.cost = o.cost;
      if (o.risk) x.risk = { chance: o.risk.chance, effects: JSON.parse(JSON.stringify(o.risk.effects)), text: say(o.risk.text) };
      if (o.remember) x.remember = say(o.remember);
      return x;
    });
    return ev;
  }

  /* The next chapter of a story the family has begun: the note it left behind comes back to the door. Generic on purpose (the demo has no way
     to know what the note was about), but it is a real continuing event: it names the story it carries on and goes through the same checks. */
  var FOLLOW = ['Word of an old matter', 'The past calls again', 'What came of it', 'An old thread tightens', 'The matter is not closed'];
  function follow(th, ctx, band, avoid, rnd) {
    var title = null, start = Math.floor(rnd() * FOLLOW.length);
    for (var i = 0; i < FOLLOW.length; i++) { var t = FOLLOW[(start + i) % FOLLOW.length]; if (avoid.indexOf(t.toLowerCase()) < 0) { title = t; break; } }
    var from = Math.max(band.from, ctx.dev), to = Math.min(band.to, ctx.dev + 30);
    if (!title || from > to) return null;
    return { title: title, kind: 'personal', from: from, to: to, continues: th.id,
      text: 'You have not forgotten how it began: ' + String(th.note).replace(/[.\s]+$/, '') + '. Now the matter comes back to your door, and everyone is waiting to see what you will do.',
      options: [
        { label: 'Face it openly', effects: [{ what: 'prestige', dir: 'gain', size: 'small' }], text: 'You faced it openly, and people took note',
          risk: { chance: 0.25, effects: [{ what: 'prestige', dir: 'loss', size: 'small' }], text: 'It went wrong in front of everyone' }, remember: 'the old matter was faced in the open' },
        { label: 'Settle it quietly with a gift', cost: 'small', effects: [{ what: 'prestige', dir: 'gain', size: 'small' }], text: 'A quiet gift settled the matter' },
        { label: 'Let it lie', effects: [], text: 'You let it lie, and in time it faded' }
      ] };
  }

  /* ctx: what H.ai.context(s) returns. Picks up to n different patterns that suit the household and have not been told lately. */
  function make(ctx, n, rnd) {
    rnd = rnd || Math.random;
    var band = bandOf(ctx.dev), avoid = (ctx.avoid || []).map(function (t) { return String(t).toLowerCase(); });
    var names = H.NAMES_M.concat(H.NAMES_F).filter(function (nm) { return !(ctx.people || []).some(function (p) { return p.name === nm; }); });
    var pool = PATTERNS.filter(function (P) {
      if (P.tall && ctx.story === 'historical') return false;
      if ((P.from || 0) > band.to || (P.to || 9999) < band.from) return false;
      var N = P.needs || {};
      if (N.spouse === true && !ctx.family.spouse) return false;
      if (N.spouse === false && ctx.family.spouse) return false;
      if (N.child === true && !ctx.family.children.some(function (a) { return a < H.ADULT_AGE; })) return false;
      if (/\{rival\}/.test(P.title + P.text) && !(ctx.rivals && ctx.rivals.length)) return false;
      return true;
    });
    var out = [], guard = 0;
    var th = (ctx.threads || []).length && rnd() < 0.8 ? ctx.threads[Math.floor(rnd() * ctx.threads.length)] : null, next = th ? follow(th, ctx, band, avoid, rnd) : null;
    if (next) out.push(next);
    while (out.length < n && pool.length && guard++ < 200) {
      var P = pool.splice(Math.floor(rnd() * pool.length), 1)[0], ev = tell(P, band, rnd, names);
      if (avoid.indexOf(ev.title.toLowerCase()) >= 0) continue;
      out.push(ev);
    }
    return out;
  }

  /* Conversations (2.0) when no provider can answer: one plain scene per topic, with the person spoken to. Free options that give something
     are left out when the person bears a grudge, and large gains never appear, so the scene passes the same checks as a model's. */
  var G = 'gain', L = 'loss', fx = function (what, dir, size) { return { what: what, dir: dir, size: size }; };
  var TALK = {
    news: { title: 'A word with {person}', text: 'You sit with {person} for an hour in {place}. Between other talk they mention what they have seen lately, and a chance that others seem to have missed.',
      options: [{ label: 'Act on what you heard', cost: 'small', effects: [fx('gold', G, 'medium')], text: 'The tip from {person} proved sound', risk: { chance: 0.3, effects: [fx('gold', L, 'small')], text: 'The tip came to nothing' } },
        { label: 'Thank them and part as friends', effects: [fx('bond', G, 'small')], text: 'You parted on warm terms' }] },
    favour: { title: 'Asking {person} for a favour', text: '{person} listens while you explain what you need. They do not say no, but they do not say yes yet either.',
      options: [{ label: 'Ask plainly', effects: [fx('prestige', G, 'small')], text: '{person} agreed, and word of it did you credit', risk: { chance: 0.4, effects: [fx('bond', L, 'small')], text: '{person} refused, and was put out to be asked' }, free: true },
        { label: 'Offer a gift with the request', cost: 'small', effects: [fx('prestige', G, 'small'), fx('bond', G, 'small')], text: '{person} accepted the gift and did as you asked' },
        { label: 'Think better of it', effects: [], text: 'You kept the request to yourself' }] },
    deal: { title: 'Striking a bargain with {person}', text: '{person} has goods and needs, and so do you. Over a long table you weigh what each side could give.',
      options: [{ label: 'Pay for their goods', cost: 'small', effects: [fx('gold', G, 'medium')], text: 'You resold the goods at a profit' },
        { label: 'Offer your labour in exchange', effects: [fx('health', L, 'small'), fx('gold', G, 'small')], text: 'Hard days of work paid off the bargain' },
        { label: 'Walk away', effects: [], text: 'No bargain was struck' }] },
    mend: { title: 'Making peace with {person}', text: 'There has been bad blood between your family and {person}. You go to them to see whether it can be put right.',
      options: [{ label: 'Apologise openly', effects: [fx('prestige', L, 'small'), fx('bond', G, 'medium')], text: 'The apology cost you face, but {person} softened' },
        { label: 'Send a generous gift', cost: 'medium', effects: [fx('bond', G, 'large')], text: '{person} accepted the gift and the quarrel faded' },
        { label: 'Leave things as they are', effects: [], text: 'Nothing changed between you' }] },
    remind: { title: '{person} is reminded of a promise', text: 'You remind {person} of what they once promised your family. They shift on their feet; they have not forgotten.',
      options: [{ label: 'Hold them to their word', keeps: true, effects: [fx('prestige', G, 'small')], text: '{person} kept their word, if not gladly', risk: { chance: 0.3, effects: [fx('bond', L, 'small')], text: '{person} kept it, but resents being pressed' } },
        { label: 'Release them from it', keeps: true, effects: [fx('bond', G, 'medium')], text: '{person} was grateful to be released' }] }
  };
  function talk(ctx, rnd) {
    var t = ctx.talk, T = t && TALK[t.topic]; if (!T) return null;
    var who = (ctx.people || []).filter(function (p) { return p.id === t.id; })[0]; if (!who) return null;
    var owed = (ctx.promises || []).filter(function (r) { return r.person === t.id && r.by === 'them'; })[0];
    var grudge = who.bond < H.ai.LIMITS.grudge;
    var options = T.options.filter(function (o) { return !(o.free && grudge); }).map(function (o) {
      var x = { label: o.label, effects: JSON.parse(JSON.stringify(o.effects)), text: o.text };
      if (o.cost) x.cost = o.cost;
      if (o.risk) x.risk = JSON.parse(JSON.stringify(o.risk));
      if (o.keeps) { if (!owed) return null; x.keeps = owed.id; }
      if (grudge && !o.cost && !o.keeps && o.effects.some(function (e) { return e.dir === 'gain' && e.what !== 'bond'; })) return null;
      return x;
    }).filter(Boolean);
    if (options.length < 2) return null;
    return { title: T.title, text: T.text, kind: 'encounter', person: { id: t.id }, from: ctx.dev, to: ctx.dev + 5, options: options };
  }

  H.ai.reserve = { BANDS: BANDS, WORDS: WORDS, PATTERNS: PATTERNS, bandOf: bandOf, tell: tell, make: make, talk: talk };
})(typeof window !== 'undefined' ? window : globalThis);
