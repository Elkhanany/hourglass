# Awareness themes: the table, the rule and the words

From release 1.27.0 Tune offers ten themes in the colours by which cancers
are known. A theme is a sand, a frame and a glow of one colour. This file
keeps what was decided about them; the guide says how they are used, and
[Engines](../engines.md) how one is made.

## 1. The table

United States usage. Signed off by the owner on 24 December 2026, all ten
rows as they stand here.

| id | name | colour | month |
|---|---|---|---|
| `breast` | Breast cancer | Pink | October |
| `childhood` | Childhood cancer | Gold | September |
| `ovarian` | Ovarian cancer | Teal | September |
| `prostate` | Prostate cancer | Light Blue | September |
| `lymphoma` | Lymphoma | Lime Green | September |
| `colorectal` | Colorectal cancer | Dark Blue | March |
| `lung` | Lung cancer | White | November |
| `pancreatic` | Pancreatic cancer | Purple | November |
| `brain` | Brain cancer | Grey | May |
| `melanoma` | Melanoma and skin cancer | Black | May |

The sources, read on 22 December 2026:

- Months: <https://www.aacr.org/patients-caregivers/awareness-months/>
- Colours: <https://www.fredhutch.org/en/news/center-news/2015/12/cancer-awareness-colors-cascade.html>
- Colours, a second list, read again on 24 December 2026 (part of it, teal
  for ovarian cancer in September among it, shows only after its "Load more"
  button):
  <https://www.nfcr.org/blog/cancer-ribbon-colors-and-what-they-represent/>

No list of colours by a national institute was found: the colours rest on
the two lists. Lung cancer is given as white or pearl; the sand is a pearl.

## 2. What is held back

- **Orange**: kidney cancer and leukaemia share it.
- **Cervical cancer**: two colours, white and teal, in the second list, with
  January for its month.
- **Bladder cancer** and **thyroid cancer**: three colours each.
- Lavender (all cancers), violet (Hodgkin lymphoma) and red (all blood
  cancers) are not in the table either. The second list gives lime green to
  non-Hodgkin lymphoma and violet to Hodgkin; the first gives lime green to
  lymphoma as a whole, as the table does.
- Other countries keep other months: the United Kingdom's calendar has
  ovarian cancer, prostate cancer and brain tumours in March
  (<https://www.cancerresearchuk.org/health-professional/awareness-and-prevention/cancer-awareness-calendar>).

## 3. The rule

Agreed by the owner on 24 December 2026.

- A theme is a colour, a plain name and a month.
- No ribbon, drawn or copied. No organisation's or campaign's name, slogan or
  logo.
- No fundraising. No health claim or advice, nothing about screening, risk or
  treatment, no figures.
- No link. The app opens no page about a cancer.
- Nothing is told by colour alone: a theme's name is in text wherever its
  colour is shown, and its colour and month are in words on its card.

Still to do before the themes are used in a store's listing: a dated search
of each name in the trade mark register, kept here, and the same look at the
listing's words and pictures.

## 4. Every word shown

On the cards, the name above and the small line under it:

- **None**: "Your own sand and frame".
- **This month**: the name of the day's theme, "Breast cancer"; in a month
  without one "No theme in December"; and while a running glass keeps the
  look before, "Breast cancer, after this glass", or, as a month without one
  begins, "No theme in December, after this glass".
- A theme: its name, and its colour and month, "Pink, October"; in its own
  month "Pink, October, this month".

Over the line the heading "Awareness themes". At the top of the main screen
the theme's name, which a screen reader hears as "Breast cancer, change the
theme". The two groups the themes' sands and frames are folded in are
"Awareness colours" (Sand tab) and "Awareness frames" (Glass tab); a frame is
heard as "Pink, inlaid in walnut". The guide has the table of section 1 and
how the cards work.

Any further line, and any link, waits for the owner's own wording.

## 5. How a theme is chosen

By hand, in any month: it stays until another card is chosen, or until the
sand or the frame is changed by hand, which ends the theme and keeps what is
in the glass as the person's own. There is no switch.

A theme always shows its frame, also for a person whose own choice is none
(from release 1.28.0). That choice is kept underneath: the card None, a month
without a theme, or a sand chosen by hand gives the bare glass back. A frame
chosen by hand under a theme turns the frame on for good, and the frame None
ends the theme too and leaves its sand in a bare glass.

**This month** is a card like the others, not chosen as the app comes. It
follows the device's own calendar and uses no network:

- A month with one theme has it on every day of the month.
- A month with several has one a day, in the order of the table, from the
  first of the month: day 1 the first, day 2 the second, and round again. In
  September the four come in the order childhood, ovarian, prostate,
  lymphoma, so childhood and ovarian have eight days and the other two seven.
  In May (31 days) brain has sixteen and melanoma fifteen; in November lung
  and pancreatic have fifteen each.
- A month with none (January, February, April, June, July, August, December)
  has the person's own sand and frame. A sand or a frame changed by hand then
  changes the person's own look and ends nothing.

While a theme is on, a tap on the name at the top opens Tune at the line of
cards and chooses nothing (to 1.27.0 it chose the next theme by hand, and so
ended This month).

The day is looked at when the app starts, every ten seconds while it is open,
and when it comes back to the front. The look of a glass whose sand is on its
way is never changed: running, resting between two rounds, or paused, it
keeps the theme it began in, also when the app was closed meanwhile. The new
day's comes when the glass ends, behind the usual cross-fade, or with a new
glass (Reset, another duration), between the old sand and the new. A glass
that waits, or has ended, changes at once. A card chosen by hand is always at
once. The cards' own words follow the day whichever card is chosen: they are
written as Tune opens, and again when the app comes back to the front with
Tune open; a chosen theme's card that a new month moves along the line stays
in view.

A theme does not touch Dark or Light, or layered sand. What is saved is one
word, the card chosen; `sand`, `finish` and `frame` stay the person's
([Settings, 3.1](settings.md)).
