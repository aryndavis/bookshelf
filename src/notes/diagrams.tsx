// The diagrams for "One library to many": each one draws a single database idea from the note.
import { Arrow, Box, Card, Figure, Person, Stamp, Table, Text } from './draw'

/** Every book row carries its owner's id, which points at the account that made it. */
export function OwnerColumn() {
  return (
    <Figure
      width={760}
      height={190}
      alt="A books table with three rows, each with an owner_id of aryn's id. An arrow runs from the owner_id column to the matching row in auth.users."
      caption="Every row says whose it is. With one user, the column looks redundant; later, it’s what tells one library from another."
    >
      <Table
        x={20}
        y={24}
        title="books"
        columns={['title', 'owner_id']}
        widths={[200, 150]}
        rows={[{ cells: ['Sula', 'aryn’s id'] }, { cells: ['Beloved', 'aryn’s id'] }, { cells: ['Little Women', 'aryn’s id'] }]}
      />
      <Arrow points={[[380, 108], [520, 108]]} label="references" />
      <Table x={530} y={50} title="auth.users" columns={['id', 'who']} widths={[120, 90]} rows={[{ cells: ['aryn’s id', 'me'], tone: 'pink' }]} tone="pink" />
      <Text x={20} y={178} font="terminal" size={17}>
        owner_id … default auth.uid() references auth.users (id) on delete cascade
      </Text>
    </Figure>
  )
}

/** The same query, from two people, through one policy. */
export function RlsFilter() {
  return (
    <Figure
      width={760}
      height={300}
      alt="Two people send the same query, select star from books. It passes through a policy box that checks owner_id equals auth.uid(). The signed-in owner gets three rows back. The signed-out visitor gets none."
      caption="Same query, different answers. Row Level Security adds the policy’s condition to every query, so rows that fail it never come back."
    >
      <Person x={60} y={82} tone="pink" label="me" />
      <Person x={60} y={232} tone="card" label="visitor" />
      <Box x={120} y={52} w={150} h={40} tone="card" shadow={false} />
      <Text x={195} y={72} anchor="middle" font="terminal" size={17}>
        select * from books
      </Text>
      <Box x={120} y={202} w={150} h={40} tone="card" shadow={false} />
      <Text x={195} y={222} anchor="middle" font="terminal" size={17}>
        select * from books
      </Text>
      <Card x={318} y={30} w={170} h={240} tone="yellow" title="policy" lines={['owner_id =', 'auth.uid()', '', 'checked on', 'every row']} />
      <Arrow points={[[270, 72], [314, 72]]} />
      <Arrow points={[[270, 222], [314, 222]]} />
      <Arrow points={[[488, 72], [532, 72]]} />
      <Arrow points={[[488, 222], [532, 222]]} />
      <Table
        x={540}
        y={20}
        title="what I get"
        columns={['title']}
        widths={[200]}
        tone="mint"
        rows={[{ cells: ['Sula'] }, { cells: ['Beloved'] }, { cells: ['Little Women'] }]}
      />
      <Box x={540} y={198} w={200} h={50} tone="card" />
      <Text x={560} y={223} font="terminal" size={18}>
        0 rows
      </Text>
      <Stamp x={690} y={223} ok={false} />
    </Figure>
  )
}

/** A boolean primary key that can only be true: a table with room for one row. */
export function Singleton() {
  return (
    <Figure
      width={760}
      height={230}
      alt="A site_owner table whose primary key column, singleton, can only be true. The first row, holding aryn's id, is accepted. A second row with true again is crossed out and refused with a duplicate key error."
      caption="A table that can hold one row. The primary key can’t repeat, and the check only allows true, so a second row has nowhere to go."
    >
      <Table
        x={20}
        y={30}
        title="site_owner"
        columns={['singleton', 'user_id']}
        widths={[130, 160]}
        tone="lilac"
        rows={[{ cells: ['true', 'aryn’s id'], tone: 'mint' }, { cells: ['true', 'someone else'], refused: true }]}
      />
      <Stamp x={350} y={100} ok />
      <Stamp x={400} y={130} ok={false} text="DUPLICATE KEY" />
      <Box x={500} y={30} w={250} h={170} tone="card" />
      <Text x={516} y={58} font="terminal" size={17}>
        singleton boolean
      </Text>
      <Text x={536} y={82} font="terminal" size={17}>
        primary key
      </Text>
      <Text x={536} y={106} font="terminal" size={17}>
        default true
      </Text>
      <Text x={536} y={130} font="terminal" size={17}>
        check (singleton)
      </Text>
      <Text x={516} y={168} size={13}>
        true is the only value allowed, and
      </Text>
      <Text x={516} y={186} size={13}>
        a primary key holds a value once.
      </Text>
    </Figure>
  )
}

/** How the libraries table sits between accounts and their books. */
export function LibrariesTable() {
  return (
    <Figure
      width={780}
      height={300}
      alt="auth.users points one-to-one at libraries, whose primary key is owner_id and which has a unique handle and a name. libraries points one-to-many at books, loans, and borrowings through their existing owner_id columns."
      caption="One new table, no new columns anywhere else. The library is found by its owner, and books were already stamped with theirs."
    >
      <Table x={14} y={40} title="auth.users" columns={['id']} widths={[120]} tone="pink" rows={[{ cells: ['aryn’s id'] }, { cells: ['friend’s id'] }, { cells: ['test account'] }]} />
      <Arrow points={[[140, 112], [196, 112]]} label="1 to 1" labelAt={[168, 96]} />
      <Table
        x={204}
        y={40}
        title="libraries"
        columns={['owner_id', 'handle', 'name']}
        widths={[110, 80, 150]}
        tone="yellow"
        rows={[{ cells: ['aryn’s id', 'aryn', 'Aryn’s Library'] }, { cells: ['friend’s id', 'friend', 'A Friend’s Library'] }]}
      />
      <Text x={214} y={180} font="terminal" size={16}>
        owner_id: primary key (one library each)
      </Text>
      <Text x={214} y={200} font="terminal" size={16}>
        handle: unique, lowercase, not a page name
      </Text>
      <Arrow points={[[548, 100], [598, 60]]} />
      <Arrow points={[[548, 112], [598, 138]]} />
      <Arrow points={[[548, 124], [598, 216]]} />
      <Text x={572} y={244} anchor="middle" font="terminal" size={16}>
        1 to many
      </Text>
      <Card x={606} y={36} w={160} h={50} tone="sky" title="books" lines={[]} />
      <Card x={606} y={114} w={160} h={50} tone="mint" title="loans" lines={[]} />
      <Card x={606} y={192} w={160} h={50} tone="lilac" title="borrowings" lines={[]} />
      <Text x={686} y={268} anchor="middle" size={13}>
        each already has owner_id
      </Text>
    </Figure>
  )
}

const BOOK_ROWS = (after: boolean) => [
  { cells: ['Sula', 'aryn'], tone: 'mint' as const },
  { cells: ['Matilda', 'friend'], tone: after ? ('mint' as const) : undefined, hidden: !after },
  { cells: ['Test book', 'test account'], hidden: true },
]

/** The visitor rule before the change (one owner's books) and after it (every library's). */
export function ReadPolicy() {
  return (
    <Figure
      width={760}
      height={250}
      alt="Two copies of the books table. Before: the policy owner_id equals site_owner_id() shows only Sula, owned by aryn. After: has_library(owner_id) shows Sula and Matilda, owned by the friend. In both, a book owned by a test account with no library stays hidden."
      caption="The one policy that changed. Visitors went from seeing the site owner’s books to seeing any library’s. An account with no library stays invisible either way."
    >
      <Text x={20} y={20} font="pixel" size={17} bold>
        Before
      </Text>
      <Text x={20} y={44} font="terminal" size={17}>
        owner_id = site_owner_id()
      </Text>
      <Table x={20} y={64} title="books, as a visitor" columns={['title', 'owner']} widths={[160, 140]} rows={BOOK_ROWS(false)} />
      <Arrow points={[[340, 128], [410, 128]]} />
      <Text x={400} y={20} font="pixel" size={17} bold>
        After
      </Text>
      <Text x={400} y={44} font="terminal" size={17}>
        has_library(owner_id)
      </Text>
      <Table x={420} y={64} title="books, as a visitor" columns={['title', 'owner']} widths={[160, 140]} rows={BOOK_ROWS(true)} />
      <Text x={20} y={232} size={13} tone="faint">
        Faded rows: there, but not returned to this reader.
      </Text>
    </Figure>
  )
}

/** A locked table, and a function that can read it on a visitor's behalf. */
export function SecurityDefiner() {
  return (
    <Figure
      width={760}
      height={290}
      alt="A visitor tries select star from libraries directly and is stopped with a NO stamp, because the table is locked. The visitor instead calls library_for('friend'), a security definer function, which reads the locked table and hands back only owner_id and name."
      caption="Closed stacks. Nobody can read libraries directly, but a security definer function can, and it hands back only the two fields the app needs."
    >
      <Person x={60} y={120} tone="card" label="visitor" />
      <Arrow points={[[90, 80], [420, 80]]} label="select * from libraries" labelAt={[260, 62]} />
      <Stamp x={460} y={80} ok={false} />
      <Table
        x={500}
        y={40}
        title="libraries"
        columns={['owner_id', 'handle']}
        widths={[120, 110]}
        tone="yellow"
        locked
        rows={[{ cells: ['aryn’s id', 'aryn'] }, { cells: ['friend’s id', 'friend'], tone: 'mint' }]}
      />
      <Arrow points={[[90, 150], [150, 150], [150, 220], [216, 220]]} />
      <Card x={224} y={186} w={230} h={70} tone="sky" title="library_for('friend')" lines={['security definer']} />
      <Arrow points={[[454, 220], [612, 220], [612, 150]]} label="reads it for you" labelAt={[540, 204]} />
      <Arrow points={[[340, 186], [340, 150]]} dashed />
      <Box x={250} y={110} w={180} h={36} tone="mint" shadow={false} />
      <Text x={340} y={129} anchor="middle" font="terminal" size={17}>
        owner_id, name
      </Text>
    </Figure>
  )
}

/** The loans table, and the three columns visitors may see through checked_out_books(). */
export function PrivateColumns() {
  return (
    <Figure
      width={760}
      height={230}
      alt="The loans table has columns book, borrower, contact, notes, loaned, and due, and is locked. The function checked_out_books() returns only book, loaned, and due. Borrower, contact, and notes never leave the table."
      caption="Visitors learn that a book is out and when it’s due back, never who has it. The function picks the columns; the table stays locked."
    >
      <Table
        x={20}
        y={24}
        title="loans"
        columns={['book', 'borrower', 'contact', 'notes', 'loaned', 'due']}
        widths={[80, 100, 100, 70, 80, 70]}
        tone="pink"
        locked
        rows={[{ cells: ['Sula', '██████', '██████', '████', 'Dec 2', 'Dec 30'] }, { cells: ['Beloved', '██████', '██████', '████', 'Dec 9', 'none'] }]}
      />
      <Arrow points={[[270, 140], [270, 176], [300, 176]]} />
      <Card x={306} y={150} w={210} h={52} tone="sky" title="checked_out_books()" lines={[]} />
      <Arrow points={[[516, 176], [556, 176]]} />
      <Table x={562} y={110} title="visitors get" columns={['book', 'loaned', 'due']} widths={[64, 60, 60]} tone="mint" rows={[{ cells: ['Sula', 'Dec 2', 'Dec 30'] }, { cells: ['Beloved', 'Dec 9', 'none'] }]} />
    </Figure>
  )
}

/** Two policies for the same action combine with OR. */
export function PoliciesOr() {
  return (
    <Figure
      width={780}
      height={320}
      alt="Signed in, I match two select policies: owners manage their books, owner_id equals me; and anyone can view a library's books, has_library(owner_id). They combine with OR, so select star from books returns my books and my friend's. Adding eq owner_id to the query returns only mine."
      caption="Policies are permissions, not intentions. Two that both let me read add up, so the query itself has to say whose books it wants."
    >
      <Person x={46} y={150} tone="pink" label="me, signed in" />
      <Card x={96} y={30} w={244} h={78} tone="yellow" title="Owners manage their books" lines={['owner_id = auth.uid()']} />
      <Card x={96} y={196} w={244} h={78} tone="yellow" title="Anyone can view libraries" lines={['has_library(owner_id)']} />
      <Box x={362} y={128} w={56} h={44} tone="card" />
      <Text x={390} y={151} anchor="middle" font="pixel" size={20} bold>
        OR
      </Text>
      <Arrow points={[[340, 69], [390, 69], [390, 124]]} />
      <Arrow points={[[340, 235], [390, 235], [390, 176]]} />
      <Arrow points={[[418, 150], [446, 150], [446, 80], [560, 80]]} label="select *" labelAt={[503, 64]} />
      <Table x={566} y={20} title="my shelf?" columns={['title', 'owner']} widths={[110, 90]} tone="red" rows={[{ cells: ['Sula', 'aryn'] }, { cells: ['Matilda', 'friend'], tone: 'pink' }]} />
      <Arrow points={[[446, 150], [446, 228], [560, 228]]} label=".eq(owner_id, mine)" labelAt={[503, 212]} />
      <Table x={566} y={182} title="my shelf" columns={['title', 'owner']} widths={[110, 90]} tone="mint" rows={[{ cells: ['Sula', 'aryn'] }]} />
    </Figure>
  )
}

/** What happens when someone opens a library's address. */
export function RequestFlow() {
  const steps: [string, string[], 'sky' | 'yellow' | 'lilac' | 'mint'][] = [
    ['1. the address', ['/friend', 'handle = friend'], 'sky'],
    ['2. library_for()', ['owner_id,', 'name'], 'yellow'],
    ['3. the query', ['books where', 'owner_id = …'], 'lilac'],
    ['4. RLS', ['has_library?', 'then the shelf'], 'mint'],
  ]
  return (
    <Figure
      width={780}
      height={170}
      alt="Four steps left to right: the address /friend gives the handle friend; library_for() returns the owner_id and name; the app asks for books where owner_id matches; RLS checks has_library and returns the shelf."
      caption="From library.arynlynn.com/friend to a shelf of books, in four hops. No handle at all means my library."
    >
      {steps.map(([title, lines, tone], i) => (
        <Card key={title} x={10 + i * 194} y={30} w={160} h={100} tone={tone} title={title} lines={lines} />
      ))}
      {[0, 1, 2].map((i) => (
        <Arrow key={i} points={[[172 + i * 194, 80], [200 + i * 194, 80]]} />
      ))}
    </Figure>
  )
}

/** A unique index on (owner_id, isbn13): one copy per library, not one per site. */
export function UniquePerOwner() {
  return (
    <Figure
      width={760}
      height={230}
      alt="Rows in books with owner and ISBN. aryn with Sula's ISBN is accepted. friend with the same ISBN is also accepted, since the owner differs. A second aryn row with the same ISBN, written as an ISBN-10, is refused because isbn13() turns it into the same number."
      caption="The index checks the pair. The same book can sit in two libraries, but not twice in one, even when the ISBN is typed the old 10-digit way."
    >
      <Text x={20} y={20} font="terminal" size={17}>
        unique index on books (owner_id, isbn13(isbn)) where isbn is not null
      </Text>
      <Table
        x={20}
        y={44}
        title="books"
        columns={['owner_id', 'isbn', 'isbn13(isbn)']}
        widths={[120, 160, 160]}
        rows={[
          { cells: ['aryn', '9781400033430', '9781400033430'], tone: 'mint' },
          { cells: ['friend', '9781400033430', '9781400033430'], tone: 'mint' },
          { cells: ['aryn', '1400033438', '9781400033430'], refused: true },
        ]}
      />
      <Stamp x={510} y={114} ok />
      <Text x={540} y={114} size={13}>
        new pair
      </Text>
      <Stamp x={510} y={140} ok />
      <Text x={540} y={140} size={13}>
        different owner
      </Text>
      <Stamp x={510} y={170} ok={false} />
      <Text x={540} y={168} size={13}>
        same owner, same
      </Text>
      <Text x={540} y={184} size={13}>
        ISBN once converted
      </Text>
    </Figure>
  )
}

/** The handles a library can't take, and the two lists that must agree. */
export function ReservedHandles() {
  return (
    <Figure
      width={780}
      height={280}
      alt="Addresses on the site: the root is my library, with pages like /stats and /notes. /friend is a library. A library named stats would collide with the Stats page. The database's check constraint and the app's RESERVED list hold the same words, and a unit test fails if they differ."
      caption="One address space, shared by pages and libraries. The database refuses a handle that’s a page name, and a test keeps its list and the app’s in step."
    >
      <Card x={20} y={20} w={200} h={56} tone="pink" title="library.arynlynn.com" lines={[]} />
      <Arrow points={[[120, 76], [120, 110], [60, 110], [60, 132]]} />
      <Arrow points={[[120, 110], [180, 110], [180, 132]]} />
      <Arrow points={[[120, 110], [300, 110], [300, 132]]} />
      <Card x={14} y={136} w={92} h={44} tone="mint" title="/stats" lines={[]} />
      <Card x={130} y={136} w={100} h={44} tone="mint" title="/friend" lines={[]} />
      <Card x={250} y={136} w={110} h={44} tone="card" dashed title="/stats ?" lines={[]} />
      <Text x={60} y={200} anchor="middle" size={13}>
        a page
      </Text>
      <Text x={180} y={200} anchor="middle" size={13}>
        a library
      </Text>
      <Text x={305} y={200} anchor="middle" size={13} tone="red">
        a library named stats?
      </Text>
      <Stamp x={305} y={234} ok={false} />
      <Box x={420} y={20} w={340} h={92} tone="yellow" />
      <Text x={434} y={42} font="pixel" size={15} bold>
        SQL: libraries_handle_check
      </Text>
      <Text x={434} y={70} font="terminal" size={16}>
        handle not in ('add', 'assets', 'book',
      </Text>
      <Text x={434} y={90} font="terminal" size={16}>
        {"  …, 'notes', 'signin', 'stats')"}
      </Text>
      <Box x={420} y={168} w={340} h={92} tone="sky" />
      <Text x={434} y={190} font="pixel" size={15} bold>
        App: RESERVED
      </Text>
      <Text x={434} y={218} font="terminal" size={16}>
        ['add', 'assets', 'book',
      </Text>
      <Text x={434} y={238} font="terminal" size={16}>
        {"  …, 'notes', 'signin', 'stats']"}
      </Text>
      <Arrow points={[[590, 116], [590, 164]]} both />
      <Text x={604} y={140} font="terminal" size={16}>
        a test checks they match
      </Text>
    </Figure>
  )
}

/** Running a migration twice ends where running it once did. */
export function RunTwice() {
  const idioms = [
    'create table if not exists',
    'create or replace function',
    'drop policy if exists, then create policy',
    'drop constraint if exists, then add constraint',
    'insert … on conflict do nothing',
  ]
  return (
    <Figure
      width={780}
      height={270}
      alt="A database state, run the migration once, the new state with an OK stamp, run it again, the same state with another OK stamp. Beside it, the five SQL idioms that make that safe."
      caption="Safe to run again. Each statement describes where the database should end up, so a second run finds it there and changes nothing."
    >
      <Card x={14} y={50} w={90} h={56} tone="card" title="before" lines={[]} />
      <Arrow points={[[104, 78], [150, 78]]} label="run" labelAt={[127, 30]} />
      <Card x={150} y={50} w={90} h={56} tone="mint" title="after" lines={[]} />
      <Arrow points={[[240, 78], [286, 78]]} label="run again" labelAt={[263, 30]} />
      <Card x={286} y={50} w={90} h={56} tone="mint" title="after" lines={[]} />
      <Stamp x={195} y={132} ok />
      <Stamp x={331} y={132} ok text="SAME" />
      <Box x={14} y={164} w={362} h={86} tone="card" />
      <Text x={28} y={188} size={13}>
        No migration tracker: I paste each file
      </Text>
      <Text x={28} y={208} size={13}>
        into the SQL Editor. If I’m not sure one
      </Text>
      <Text x={28} y={228} size={13}>
        ran, I run it, so a second run must be harmless.
      </Text>
      <Box x={400} y={20} w={366} h={230} tone="yellow" />
      <Text x={416} y={46} font="pixel" size={16} bold>
        The idioms
      </Text>
      {idioms.map((idiom, i) => (
        <g key={idiom}>
          <Box x={418} y={70 + i * 36} w={14} h={14} tone="mint" shadow={false} />
          <Text x={444} y={78 + i * 36} font="terminal" size={15}>
            {idiom}
          </Text>
        </g>
      ))}
    </Figure>
  )
}
