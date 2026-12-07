-- Each person's language for the screens, and the language the AI writes learning content in for them.
-- Empty for every existing account: never chosen, which means English.
ALTER TABLE "User" ADD COLUMN "uiLanguage" TEXT,
ADD COLUMN "contentLanguage" TEXT;
