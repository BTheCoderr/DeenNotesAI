import type { Href } from "expo-router";

import type { VerseKey } from "../library/verse-links";

/**
 * What each journey holds. The questions are about someone's own life. They never explain an ayah, give a ruling or
 * promise a reward, and an ayah appears here only as a reference. Its words always come from the Quran source.
 */
export type JourneyDay = {
  theme: string;
  verse?: VerseKey;
  question: string;
  /** One small thing to do first, in a sentence or two. */
  guide?: string;
  /** Somewhere in the app that helps with this step. */
  tool?: { label: string; href: Href };
  /** Shows what was kept from these days, first to last, beside the question. */
  review?: readonly [number, number];
};

export type Panel = "prepare" | "fasting" | "duas" | "saved" | "carry";

export type JourneyContent = {
  /** What one part is called. */
  unit: "Day" | "Step" | "Night";
  /** Said once, before joining. */
  about: string;
  days: readonly JourneyDay[];
  /** Something like it that is open all year, shown while the journey has not begun. */
  meanwhile?: { title: string; sub: string; href: Href };
  /** One tag for every note. Without it, each note gets its own theme. */
  tag?: string;
  /** Parts of the app someone needs beside the days. They use what is already saved there. */
  panels?: readonly Panel[];
  /** This journey also opens by the person's own prayer calendar, whatever the campaign dates say. */
  season?: "companion" | "lastTen" | "after";
};

const PACE = "Go at your own pace. Each day waits for you, and there is no streak to keep.";
const READ: JourneyDay["tool"] = { label: "Open the Quran", href: "/(tabs)/quran" };

export const CONTENT: Record<string, JourneyContent> = {
  "7-days-of-quran": {
    unit: "Day",
    about: `Read an ayah, answer one question for yourself, and keep what stays with you. ${PACE}`,
    days: [
      { theme: "Intention", verse: "6:162", question: "What would you like your days to be for?" },
      { theme: "Gratitude", verse: "14:7", question: "What is one thing you are thankful for today?" },
      { theme: "Patience", verse: "2:153", question: "Where would a little more patience help you right now?" },
      { theme: "Mercy", verse: "18:10", question: "Where have you felt mercy, or needed it, lately?" },
      { theme: "Trust in Allah", verse: "65:3", question: "What are you carrying that you would like to entrust to Allah?" },
      { theme: "Forgiveness", verse: "39:53", question: "What would you like to put right, or let go of?" },
      { theme: "Hope", verse: "94:5", question: "What are you hopeful about, even quietly?" },
    ],
  },

  "gentle-return": {
    unit: "Day",
    about: `However long it has been, begin here. Each day has one ayah, one small step and one question. ${PACE}`,
    days: [
      { theme: "Intention", verse: "29:69", guide: "Read the ayah once, slowly. That is enough for a first day.", question: "What made you want to come back?" },
      { theme: "Gratitude", verse: "2:152", guide: "Before you write, name one good thing from today out loud.", question: "What stayed with you, even while you were away?" },
      { theme: "Forgiveness", verse: "4:110", guide: "Listen to the ayah with your eyes closed, then write only for yourself.", question: "What would you like to leave behind you?" },
      { theme: "Remembrance", verse: "13:28", guide: "Put the phone down for one quiet minute, then come back to this page.", question: "When in your day is there room for a quiet moment?" },
      { theme: "Patience", verse: "11:115", guide: "Think of one habit you would like back, and make it smaller than you think it should be.", question: "What would you do differently if you were not in a hurry?" },
      { theme: "Hope", verse: "12:87", guide: "Read the ayah, then read what you wrote on your first day.", question: "What feels possible now that did not feel possible before?" },
      { theme: "Moving forward", verse: "59:18", guide: "Choose one thing you can do on an ordinary Tuesday, and write down when.", question: "What is one small thing you want to keep doing?", review: [1, 6] },
    ],
  },

  "prepare-for-ramadan": {
    unit: "Step",
    about: "A few short steps to plan the month your way: your reading, your intentions, your duas and, if you like, your giving. Do them in any order.",
    tag: "Ramadan",
    panels: ["prepare"],
    days: [
      { theme: "Your intention", verse: "2:183", question: "What do you hope this Ramadan will be for you?", guide: "You can add it to your list of intentions too, so it is there on the first night." },
      { theme: "Your Quran time", verse: "2:185", question: "When in your day could you open the Quran, and for how long?", guide: "Choose a time that would still work on a tired day.", tool: { label: "Set a reading time", href: "/ramadan-prep" } },
      { theme: "Your duas", verse: "2:186", question: "Who and what do you want to remember in your duas?", guide: "Write the first few now. You can keep adding to the list below." },
      { theme: "Your ordinary days", question: "What could you do earlier, or leave out, to make the month calmer?", guide: "Think about sleep, work, school runs and who cooks.", tool: { label: "Plan around prayer times", href: "/salah-planner" } },
      { theme: "The people around you", question: "Who would you like to share a meal, a message or a visit with?" },
      { theme: "Ready enough", question: "What is already in place, and what can simply wait?", guide: "Nobody arrives with everything done.", review: [1, 5] },
    ],
  },

  "ramadan-companion": {
    unit: "Day",
    about: "Your fasting times, your plan and one quiet question a day. If you are not fasting, for any reason, the reflections are for you too.",
    tag: "Ramadan",
    panels: ["fasting", "duas"],
    season: "companion",
    days: [
      { theme: "Beginning", verse: "2:185", question: "How does it feel to begin?" },
      { theme: "Asking", verse: "2:186", question: "What do you most want to ask for this month?" },
      { theme: "Before dawn", question: "What are the minutes before Fajr like in your home?" },
      { theme: "Slowing down", question: "What did you notice today because the day was quieter?" },
      { theme: "Your words", question: "Which conversation today went better than it might have?" },
      { theme: "At sunset", question: "What was the first thing you thought of at Maghrib?" },
      { theme: "One week", question: "What has surprised you so far?", review: [1, 6] },
      { theme: "Reading", question: "Which ayah have you read this week that you want to come back to?", tool: READ },
      { theme: "Feeding someone", question: "Whom could you feed, or help to feed, this week?" },
      { theme: "Tiredness", question: "What can you put down so that you can rest?" },
      { theme: "Family", question: "Which Ramadan memory from your family do you want to keep?" },
      { theme: "Phone away", question: "What would you do with one hour less on your phone?" },
      { theme: "The people who pray beside you", question: "Who have you been glad to see lately?" },
      { theme: "Two weeks", question: "What do you want more of in the days ahead?", review: [8, 13] },
      { theme: "The middle", question: "What has become easier, and what is still hard?" },
      { theme: "A hard hour", question: "What helped you through a difficult part of today?" },
      { theme: "Someone else’s need", question: "Whose situation has been on your mind?" },
      { theme: "Your home", question: "What small thing would make your home feel calmer tonight?" },
      { theme: "Silence", question: "What is there to hear when the house is quiet?" },
      { theme: "The nights ahead", question: "How would you like to spend the last nights of the month?" },
      { theme: "Three weeks", question: "Which day of this month would you like to remember?", review: [15, 20] },
      { theme: "A name in your dua", question: "Whose name do you want to say in your dua tonight?" },
      { theme: "Something to repair", question: "Is there someone you would like to make peace with?" },
      { theme: "A teacher", question: "Who first taught you something about your faith?" },
      { theme: "Enough", question: "What do you have enough of?" },
      { theme: "Giving quietly", question: "What could you give without anyone knowing?" },
      { theme: "What stays", question: "What do you hope will still be with you next month?" },
      { theme: "Thank you", question: "Who made this month easier for you?" },
      { theme: "Farewell", question: "What would you say to yourself on the first night, now that you know how it went?", review: [22, 28] },
    ],
  },

  "last-ten-nights": {
    unit: "Night",
    about: "Your duas, your saved ayahs and a few lines for each night. No one knows for certain which night is Laylat al-Qadr, so every night has a page. Use them on any night you like.",
    tag: "Ramadan",
    panels: ["duas", "saved", "fasting"],
    season: "lastTen",
    days: [
      { theme: "Arriving", verse: "97:1", question: "What do you want to bring with you into these nights?" },
      { theme: "Asking", verse: "2:186", question: "If you could ask for one thing tonight, what would it be?" },
      { theme: "For your family", verse: "25:74", question: "What do you want to ask for the people you live with?" },
      { theme: "Letting go", question: "What are you ready to ask forgiveness for?" },
      { theme: "For someone far away", question: "Who needs your dua and does not know it?" },
      { theme: "For those before you", question: "Who has passed away that you would like to remember tonight?" },
      { theme: "A steady heart", verse: "3:8", question: "What do you want your heart to hold on to?" },
      { theme: "For the world", question: "Which people or place do you want to remember tonight?" },
      { theme: "Yourself, a year from now", question: "What do you hope will be different by next Ramadan?" },
      { theme: "Gathering up", question: "What do you want to keep from these nights?", guide: "In a shorter month this page can wait for the day after.", review: [1, 9] },
    ],
  },

  "after-ramadan": {
    unit: "Step",
    about: "Look back at what you wrote, choose one thing to carry forward, and return to an ordinary week without losing all of it.",
    tag: "Ramadan",
    panels: ["carry"],
    season: "after",
    days: [
      { theme: "Looking back", question: "What do you want to remember about this Ramadan?", guide: "Read a few of your notes first, if you kept any.", tool: { label: "See your Ramadan notes", href: "/(tabs)/reflect?journey=ramadan-companion" } },
      { theme: "One thing", verse: "41:30", question: "Which one habit do you want to carry forward?", guide: "Pick the smallest version you could keep on a busy day." },
      { theme: "Your reading", question: "What pace of reading fits an ordinary week?", tool: READ },
      { theme: "Your duas", verse: "3:8", question: "Which dua do you want to keep asking?" },
      { theme: "The people", question: "Whom do you want to keep close now that the month is over?" },
      { theme: "Shawwal", question: "Do you have plans for Shawwal, or would you rather rest?", guide: "Either answer is fine here. For questions about fasting in Shawwal or making up days, ask someone you trust to know." },
      { theme: "A letter ahead", question: "What would you like to tell yourself before next Ramadan?", review: [1, 6] },
    ],
  },

  "30-days-of-gratitude": {
    unit: "Day",
    about: `Thirty small prompts. A line or two is enough for any of them. ${PACE}`,
    tag: "Gratitude",
    meanwhile: { title: "Gratitude journal", sub: "Open all year, apart from this journey", href: "/gratitude" },
    days: [
      { theme: "Something from this morning", verse: "14:7", question: "What was good about this morning?" },
      { theme: "Someone who taught you", question: "Who taught you something you still use?" },
      { theme: "A meal", question: "Which meal do you remember fondly, and who was there?" },
      { theme: "Your hands", question: "What did your hands let you do today?" },
      { theme: "A door that opened", question: "When did something work out better than you planned?" },
      { theme: "A place", question: "Where do you feel most at ease?" },
      { theme: "A small kindness", question: "What did someone do for you that they may have forgotten?", review: [1, 6] },
      { theme: "Something you use every day", question: "Which ordinary thing would you miss first?" },
      { theme: "A friend", question: "What do you value in a friend you have known for years?" },
      { theme: "Water", question: "When did a glass of water last taste wonderful?" },
      { theme: "A hard year", question: "What good came from a difficult time?" },
      { theme: "Your name", question: "Who gave you your name, and what do you like about it?" },
      { theme: "An older person", question: "What have you learned from someone older than you?" },
      { theme: "Something you can see", question: "What is beautiful within ten steps of you?", review: [8, 13] },
      { theme: "A child", question: "What has a child made you notice again?" },
      { theme: "Rest", question: "When did you last wake up rested?" },
      { theme: "Work", question: "Which part of your work or study are you glad to do?" },
      { theme: "A stranger", question: "When did someone you did not know help you?" },
      { theme: "Something you waited for", question: "What do you have now that you once hoped for?" },
      { theme: "A sound", question: "Which voice or sound makes you feel at home?" },
      { theme: "Something you can do", question: "What can you do today that you could not do a few years ago?", review: [15, 20] },
      { theme: "Your health", question: "Which part of your body quietly does its job?" },
      { theme: "A book or a sentence", question: "Which words came to you at the right time?" },
      { theme: "The weather", question: "What was the sky like today?" },
      { theme: "A mistake", question: "Which mistake taught you something worth having?" },
      { theme: "Your neighbours", question: "Who makes the place you live better?" },
      { theme: "Something you gave", question: "When did giving something away make you happy?" },
      { theme: "A prayer", question: "When did a prayer bring you calm?", review: [22, 27] },
      { theme: "Someone to thank", question: "Whom could you thank this week, and what would you say?" },
      { theme: "Thirty days", question: "What do you notice more easily now?", guide: "Look through a few of your answers before you write.", tool: { label: "See your gratitude notes", href: "/(tabs)/reflect?journey=30-days-of-gratitude" } },
    ],
  },

  "quran-journal": {
    unit: "Day",
    about: `Seven short lessons. Each one adds something real to a journal you keep. ${PACE}`,
    tag: "Quran journal",
    days: [
      { theme: "Your first page", verse: "96:1", question: "What do you want this journal to be for?", guide: "There is no right way to do this. A single sentence is a page." },
      { theme: "Write beside an ayah", question: "Which ayah did you choose, and what made you stop there?", guide: "Open any surah, tap an ayah and write under Reflect. What you write stays with that ayah.", tool: READ },
      { theme: "Link an ayah to a thought", question: "What happened this week that you would like to put beside an ayah?", guide: "Keep your answer here, then open the note, choose Organize and link an ayah. You will find it from either side." },
      { theme: "Give it a topic", question: "Which three topics would you like to be able to find again?", guide: "Open any note, choose Organize and add a topic such as patience or family. Topics gather notes from different days." },
      { theme: "Make a folder", question: "How would you arrange your notes if they were on a real shelf?", guide: "In Reflections, open Organize and name a new folder. You can move this note into it.", tool: { label: "Open Reflections", href: "/(tabs)/reflect" } },
      { theme: "Find it again", question: "Which note were you glad to read again?", guide: "In Reflections, search for a word you remember writing, or a surah name.", tool: { label: "Search your notes", href: "/(tabs)/reflect" } },
      { theme: "Return to the ayah", question: "What do you see now that you did not see on the first day?", guide: "Open an ayah from one of your notes and read around it.", review: [1, 6] },
    ],
  },

  "discover-al-fatihah": {
    unit: "Day",
    about: `The opening surah, one verse a day. Read it, hear it, and keep what you want to remember in prayer. ${PACE}`,
    tag: "Al-Fatihah",
    days: [
      { theme: "The first verse", verse: "1:1", question: "What do you begin with these words, and what would you like to?" },
      { theme: "The second verse", verse: "1:2", question: "What comes to mind first when you say this verse?" },
      { theme: "The third verse", verse: "1:3", question: "Where have you seen mercy this week?" },
      { theme: "The fourth verse", verse: "1:4", question: "What would you like to have done by the end of your life?" },
      { theme: "The fifth verse", verse: "1:5", question: "What do you need help with today?" },
      { theme: "The sixth verse", verse: "1:6", question: "Which decision would you like guidance for?" },
      { theme: "The seventh verse", verse: "1:7", question: "Whose example do you want to follow, and why?", guide: "Listen to the whole surah once before you write.", tool: { label: "Open the whole surah", href: "/quran/1" }, review: [1, 6] },
    ],
  },

  "month-of-reflection": {
    unit: "Day",
    about: `One question a day, with a look back every week. ${PACE}`,
    tag: "Reflection",
    days: [
      { theme: "Where you are", question: "How would you describe this season of your life in one sentence?" },
      { theme: "What takes your time", question: "What did you give most of today to?" },
      { theme: "A quiet worry", question: "What have you been carrying without telling anyone?" },
      { theme: "Something unfinished", question: "What would you like to finish, or finally stop?" },
      { theme: "Your mornings", question: "What would a good first hour look like?" },
      { theme: "A promise", question: "Which promise to yourself still matters?" },
      { theme: "First week", question: "What keeps coming up in your answers?", review: [1, 6] },
      { theme: "Someone you miss", question: "Whom have you been meaning to call?" },
      { theme: "A strong feeling", question: "When did you last feel something strongly, and what was it about?" },
      { theme: "Saying no", question: "What would you say no to if it were easy?" },
      { theme: "Being wrong", question: "What have you changed your mind about?" },
      { theme: "Where you learned it", question: "Which belief about yourself came from someone else?" },
      { theme: "Prayer", question: "Which prayer of the day do you find easiest to be present in?" },
      { theme: "Second week", question: "What would the you of two weeks ago be glad to hear?", review: [8, 13] },
      { theme: "Money", question: "What did you last spend on that was truly worth it?" },
      { theme: "Your phone", question: "What are you usually looking for when you pick it up?" },
      { theme: "Forgiving", question: "What would it take to put an old hurt down?" },
      { theme: "Being seen", question: "What do you wish people understood about you?" },
      { theme: "A place to return to", question: "Which ayah, place or person do you go back to when things are hard?" },
      { theme: "Doing good unseen", question: "What good thing do you do that nobody notices?" },
      { theme: "Third week", question: "Which answer from this week was hardest to write?", review: [15, 20] },
      { theme: "Time", question: "What would you do with one free afternoon?" },
      { theme: "Your parents", question: "What do you understand about your parents now?" },
      { theme: "Fear", question: "What would you try if you were less afraid?" },
      { theme: "Your body", question: "What is your body asking you for?" },
      { theme: "Change", question: "What is different about you since last year?" },
      { theme: "A gift", question: "What do people come to you for?" },
      { theme: "Fourth week", question: "What do you want to do about something you wrote this month?", review: [22, 27] },
      { theme: "The next month", question: "What is one thing you want to make room for?" },
      { theme: "The whole month", question: "If someone asked what this month taught you, what would you say?", guide: "Read a few of your pages first.", tool: { label: "See the whole month", href: "/(tabs)/reflect?journey=month-of-reflection" } },
    ],
  },
};
