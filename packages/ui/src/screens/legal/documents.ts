// The three legal pages, as plain text. Every statement about what is stored must stay true of the code:
// when a cookie, a stored value or an outside service changes, change it here too.

export type LegalKind = 'terms' | 'privacy' | 'cookies';

export type LegalDocument = {
  title: string;
  lead: string;
  /** The day this text last changed, written out. */
  updated: string;
  sections: ReadonlyArray<{ title: string; paragraphs: readonly string[] }>;
};

/** Where to write to us. One place, so the pages cannot disagree. */
export const CONTACT = 'contact@peakfiction.app';

/** The company that runs Peak Fiction and answers for it in law. */
export const COMPANY = {
  name: 'NECIUDAN DEV S.L.',
  taxId: 'NIF B05627666',
  address: "Carrer d'Espronceda 31, esc. 2, 2o 2a, 08005 Barcelona, Spain",
  city: 'Barcelona',
} as const;

const WHO = `Peak Fiction is run by ${COMPANY.name} (${COMPANY.taxId}), ${COMPANY.address}. Email: ${CONTACT}.`;

const UPDATED = '1 January 2027';

const terms: LegalDocument = {
  title: 'Terms of use',
  lead: 'The rules for using Peak Fiction, on the website and in the phone app. By signing in you agree to them.',
  updated: UPDATED,
  sections: [
    {
      title: 'What Peak Fiction is',
      paragraphs: [
        WHO,
        'Peak Fiction is a tracker for anime and manga. You keep a library with your progress, scores, reviews, lists and yearly goals, and you find what to pick up next.',
        'It is free. The code is open source under the GNU Affero General Public License, version 3.',
      ],
    },
    {
      title: 'Your account',
      paragraphs: [
        'You sign in with a Bluesky or other AT Protocol account. Peak Fiction does not create accounts and never sees your password. The rules of the service that hosts your account apply to it too.',
        'You must be old enough to hold that account: at least 13, or older where the law in your country says so.',
        'You are responsible for what is done through your account on Peak Fiction. Sign out on devices you share.',
      ],
    },
    {
      title: 'What you post',
      paragraphs: [
        'Your entries, scores, reviews and lists are yours. They are saved as records in your own account, and like posts on Bluesky they are public on the network.',
        'By posting them you allow Peak Fiction to store a copy and to show it to other people who use Peak Fiction, for as long as the record exists.',
        'Do not post anything illegal, hateful, harassing or sexually explicit, anything that gives away the private details of another person, spam, or text you have no right to share. Mark nothing as your own that is not.',
        'We may hide or remove from Peak Fiction anything that breaks these rules, and stop an account from using Peak Fiction. That does not delete anything from your own account.',
      ],
    },
    {
      title: 'Reporting a problem',
      paragraphs: [
        `To report a review, a list or a person, write to ${CONTACT} with a link to it. We look at every report.`,
      ],
    },
    {
      title: 'The catalog and the covers',
      paragraphs: [
        'Titles, descriptions and covers come from open catalogs and belong to their owners. Peak Fiction is not affiliated with any studio, publisher or streaming service. Catalog details can be wrong or out of date.',
        `If you own the rights to something shown here and want it removed, write to ${CONTACT}.`,
      ],
    },
    {
      title: 'Recommendations',
      paragraphs: [
        'Some suggestions are chosen by an AI model. They are suggestions only and can miss.',
      ],
    },
    {
      title: 'Fair use of the service',
      paragraphs: [
        'Do not try to break Peak Fiction, get around its limits, collect other people\'s data in bulk, or use it in a way that makes it worse for others.',
      ],
    },
    {
      title: 'No warranty',
      paragraphs: [
        'Peak Fiction is provided as it is. We try to keep it running and correct, but we do not promise that it will always be available or free of mistakes. As far as the law allows, we are not liable for loss that comes from using it. Nothing here limits rights you have as a consumer that cannot be limited by law.',
        'Because the original of your library is in your own account, it stays there if Peak Fiction is unavailable or closes.',
      ],
    },
    {
      title: 'Changes and contact',
      paragraphs: [
        'We may change these terms. The date at the top shows when they last changed, and a change that matters is announced on the site before it takes effect. If you keep using Peak Fiction after that, the new terms apply.',
        'These terms are governed by the law of Spain. If you use Peak Fiction as a consumer, you keep the protection of the law of the country you live in, and you can bring a claim in its courts.',
        `Questions: ${CONTACT}.`,
      ],
    },
  ],
};

const privacy: LegalDocument = {
  title: 'Privacy policy',
  lead: 'What Peak Fiction knows about you, why, who else receives it, and how to have it removed. It covers the website and the phone app.',
  updated: UPDATED,
  sections: [
    {
      title: 'Who is responsible',
      paragraphs: [
        WHO,
        `The company decides how the data described here is used. For anything about your data, write to ${CONTACT}.`,
      ],
    },
    {
      title: 'What we hold',
      paragraphs: [
        'Your account: its AT Protocol identifier, your handle, display name and picture, as they are public on your profile. We never receive your password or your email address.',
        'Your library: a copy of the entries, scores, reviews, lists and yearly goals you save. The originals are records in your own account and are public on the network, like posts on Bluesky.',
        'Your sign-in: a session that lasts up to 60 days, and the keys your own server gave us so that we can save records for you. On the phone app the session is kept in the phone\'s secure storage.',
        'Assistants you connect: when you let an AI assistant such as Claude act for you, we keep its name, what you allowed and a fingerprint of the key it was given. Not the key itself.',
        'How you use it: the days you opened Peak Fiction, which features you used and on how many days, and the site that sent you here when the link said. We look at these as totals.',
        'Your network address: counted for a few minutes to stop abuse, then forgotten. Our host also keeps ordinary request logs for a short time.',
        'Lists you import from other services are turned into entries in your library.',
      ],
    },
    {
      title: 'Why we hold it',
      paragraphs: [
        'To provide the service you asked for when you signed in: keeping you signed in, saving and showing your library, and showing it to other people who use Peak Fiction.',
        'For our legitimate interest in keeping the service safe and in learning which features are used, with as little data as that takes.',
        'We do not show ads, we do not sell or rent data, and we do not build profiles for anyone else.',
      ],
    },
    {
      title: 'Who else receives it',
      paragraphs: [
        'Your own account server, and through it the AT Protocol network: everything you save to your library is written there.',
        'Netlify hosts the site. Supabase hosts the database, in the European Union. They process data for us and may not use it for anything else.',
        'Anthropic provides the AI model behind the pick on the 3x3 page. It is sent the nine titles you chose and a shortlist of candidates. It is not sent your handle or anything else about you.',
        'Cover images load straight from the catalogs they belong to, so those sites see your network address when a cover loads.',
        'An AI assistant you connect yourself receives what you allowed: what you and others share on Peak Fiction, and your lists to edit. What that assistant does with it is between you and its maker.',
        'People you follow are read from Bluesky. If you choose to post a review or a list to Bluesky, that post is sent there.',
        'Some of these companies are in the United States. Where data leaves the European Economic Area, it does so under the safeguards the law requires, such as the European Commission\'s standard contractual clauses.',
      ],
    },
    {
      title: 'How long we keep it',
      paragraphs: [
        'A session ends when you sign out, or after 60 days. Abuse counters last a few minutes.',
        'A connected assistant stops working when you remove it under Account, or a year after it was last used. Signing out of the site does not remove it. While one is connected we keep the keys your server gave us, so that it can save your lists.',
        'Our copy of a record is removed when you delete the record. When your account is deleted from the network, our copy of your library and your usage history are removed with it.',
        'Everything else is kept until you ask us to remove it.',
      ],
    },
    {
      title: 'Your rights',
      paragraphs: [
        'You can see your records as they are stored from the Account page, and change or delete any of them on Peak Fiction or with any other AT Protocol app.',
        `You can ask us for a copy of what we hold about you, to correct it, to delete it, or to stop using it. Write to ${CONTACT} from a way that shows the account is yours, and we answer within one month.`,
        'Deleting our copy does not delete the records in your own account. Those are yours to remove, and we tell you how.',
        'If you live in the European Union, the United Kingdom or another place with a data protection law, you can also complain to the data protection authority where you live. In Spain that is the Agencia Española de Protección de Datos (aepd.es).',
      ],
    },
    {
      title: 'Children',
      paragraphs: [
        'Peak Fiction is not meant for children under 13, or under the age at which the law in your country lets you agree to this yourself. If you believe a child has signed in, write to us and we remove what we hold.',
      ],
    },
    {
      title: 'Changes',
      paragraphs: [
        'When this policy changes, the date at the top changes with it. A change that matters is announced on the site first.',
      ],
    },
  ],
};

const cookies: LegalDocument = {
  title: 'Cookies',
  lead: 'Peak Fiction uses two cookies, both needed to sign you in. There are no advertising cookies, no analytics cookies and none from other companies, which is why no cookie banner is shown.',
  updated: UPDATED,
  sections: [
    {
      title: 'The cookies',
      paragraphs: [
        'pf_session keeps you signed in. It is set when you sign in, lasts up to 60 days, and is removed when you sign out.',
        'pf_login protects the sign-in itself. It is set when you start to sign in and lasts at most 15 minutes.',
        'Neither can be read by scripts or by other sites.',
      ],
    },
    {
      title: 'Kept in your browser',
      paragraphs: [
        'pf_theme remembers whether you chose the light or the dark look. It is only there once you choose.',
        'pf-known remembers that this browser has signed in before, so the right page shows without a flash. It is removed when you sign out.',
        'Both stay in your browser and are not sent to us.',
      ],
    },
    {
      title: 'The phone app',
      paragraphs: [
        'The app uses no cookies of its own. Your session is kept in the phone\'s secure storage, and signing in opens your own server\'s page in the phone\'s browser.',
      ],
    },
    {
      title: 'Turning them off',
      paragraphs: [
        'You can block or delete cookies in your browser\'s settings. Without pf_session you cannot stay signed in. Pages that need no sign-in still work.',
      ],
    },
  ],
};

export const LEGAL: Record<LegalKind, LegalDocument> = { terms, privacy, cookies };

/** The three pages in the order they are linked. */
export const LEGAL_LINKS: ReadonlyArray<{ kind: LegalKind; href: string; label: string }> = [
  { kind: 'terms', href: '/terms', label: 'Terms' },
  { kind: 'privacy', href: '/privacy', label: 'Privacy' },
  { kind: 'cookies', href: '/cookies', label: 'Cookies' },
];
