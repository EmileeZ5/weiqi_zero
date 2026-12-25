import { CONTACT } from './contact.js'

// The privacy page and the terms. In English only: a translation could promise
// something the English does not.
const UPDATED = '25 December 2026'

function Contact() {
  if (!CONTACT) return <p>A contact address will be published here before the site launches.</p>
  return (
    <p>
      Write to <a href={`mailto:${CONTACT}`}>{CONTACT}</a>.
    </p>
  )
}

const PAGES = {
  privacy: {
    title: 'Privacy',
    sections: [
      [
        'Playing without an account',
        ['You can play without an account. The server keeps the games you play (the moves and settings) so you can return to them or share them. They are not stored with your name.'],
      ],
      [
        'If you create an account',
        [
          'We store your username, your password (only as a scrambled hash, never as text), your bio and chosen picture, the date you joined, your games and results, and your sign-ins, which expire after 30 days.',
          'Anyone can see your username, picture, bio, join date, record and recent games. Do not put your real name or contact details in them unless you want them public.',
        ],
      ],
      [
        'Your IP address',
        ['The server holds your IP address briefly to stop abuse, and does not save it in its database. The companies that host the site may record it in their own logs.'],
      ],
      [
        'In your browser',
        ['Settings, puzzle progress, imported games, recent searches and your sign-in are saved in your browser. There are no adverts, no analytics and no tracking cookies. Game files you import are sent to the server to be read, and are not kept there.'],
      ],
      [
        'Sharing and deleting',
        [
          'We do not sell your information. It is handled only by us and the companies that host the site.',
          'To delete your account and its games, choose Account and security on your profile, then Delete account. To have a game played without an account removed, or to ask for a copy of your information, contact us.',
        ],
      ],
    ],
  },
  terms: {
    title: 'Terms',
    sections: [
      ['Who can use it', ['You may play at any age without an account. To create an account you must be at least 13, or older if your country requires it.']],
      [
        'Be decent',
        [
          'Do not use offensive, hateful, sexual or threatening usernames or bios, pretend to be someone else, post other people’s private details, cheat, or try to break or overload the site.',
          'We may remove content, games or accounts that do.',
        ],
      ],
      [
        'No promises',
        [
          'The site is free and provided as it is. It may change, break, lose data or close at any time. As far as the law allows, we are not responsible for any loss from using it.',
        ],
      ],
      ['Links', ['News headlines and other links lead to sites we do not run.']],
    ],
  },
}

export default function Legal({ page }) {
  const { title, sections } = PAGES[page]
  return (
    <div className="legal">
      <article className="card" lang="en">
        <h2>{title}</h2>
        <p className="hint">Last updated {UPDATED}</p>
        {sections.map(([heading, paragraphs]) => (
          <section key={heading}>
            <h3>{heading}</h3>
            {paragraphs.map((text) => (
              <p key={text}>{text}</p>
            ))}
          </section>
        ))}
        <section>
          <h3>Contact and reports</h3>
          <Contact />
        </section>
      </article>
    </div>
  )
}
