// src/config/passport.js
import dotenv from "dotenv";
import crypto from "crypto";
import passport from "passport";
import { Strategy as GoogleStrategy } from "passport-google-oauth20";
import { userTable } from "../models/user.models.js";

dotenv.config();

// The strategy throws on boot if credentials are missing, so Google login is optional.
export const isGoogleEnabled = Boolean(
    process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET && process.env.GOOGLE_CALLBACK_URL
);

/** Make a unique username from the email prefix, e.g. "ali", "ali1", "ali2"... */
const uniqueUsername = async (email) => {
    const base = email.split("@")[0].toLowerCase().replace(/[^a-z0-9_.-]/g, "").slice(0, 24) || "user";
    let candidate = base;
    let i = 0;
    while (await userTable.exists({ username: candidate })) {
        i += 1;
        candidate = `${base}${i}`;
    }
    return candidate;
};

if (isGoogleEnabled) {
    passport.use(
        new GoogleStrategy(
            {
                clientID: process.env.GOOGLE_CLIENT_ID,
                clientSecret: process.env.GOOGLE_CLIENT_SECRET,
                callbackURL: process.env.GOOGLE_CALLBACK_URL,
            },
            async (accessToken, refreshToken, profile, done) => {
                try {
                    const email = profile.emails?.[0]?.value?.toLowerCase();
                    if (!email) return done(new Error("Google account has no email"), null);

                    let user = await userTable.findOne({ googleId: profile.id });
                    if (user) return done(null, user);

                    // Link to an existing account with the same (Google-verified) email
                    user = await userTable.findOne({ email });
                    if (user) {
                        user.googleId = profile.id;
                        user.isEmailVerified = true;
                        if (!user.avatar) user.avatar = profile.photos?.[0]?.value || null;
                        await user.save({ validateBeforeSave: false });
                        return done(null, user);
                    }

                    const newUser = await userTable.create({
                        googleId: profile.id,
                        email,
                        username: await uniqueUsername(email),
                        fullName: profile.displayName,
                        avatar: profile.photos?.[0]?.value || null,
                        isEmailVerified: true,
                        password: crypto.randomBytes(32).toString("hex"),
                    });

                    return done(null, newUser);
                } catch (error) {
                    return done(error, null);
                }
            }
        )
    );
}

export default passport;
