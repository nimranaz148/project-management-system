
import mongoose, {Schema} from "mongoose";
import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import crypto from "crypto";



const userSchema = new Schema({
    avatar: {
        type: String,
        default: null,
    },
    // Storage key of an uploaded avatar (the bucket is private; avatar then holds a signing redirect)
    avatarKey: {
        type: String,
        default: null,
    },
    username: {
        type: String,
        required: true,
        lowercase: true,
        trim: true,

    },
    email: {
        type: String,
        required: true,
        unique: true,
        lowercase: true,
        trim: true,
    },
    fullName: {
        type: String,
        trim: true, 
    },
    password: {
        type: String,
        required: [true, "Password is required"],
    },
    isEmailVerified: {
        type: Boolean,
        default: false,
    },
    refreshToken: {
        type: String,
    },
    forgotPasswordToken: {
        type: String,
    },
    forgotPasswordTokenExpiry: {
        type: Date,
    },
    emailVerificationToken: {
        type: String,
    },
    emailVerificationTokenExpiry: {
        type: Date,
    },
    googleId: {
        type: String,
        default: null,
    }
}, {
    timestamps: true,
});


//-----------------------------Pre Hooks----------------


userSchema.pre("save", async function () {
    if (!this.isModified("password")) {
        //if password is not modified then return next()
        return ;
    }
    
    this.password = await bcrypt.hash(this.password, 10);
})

//-------------------------Compare PASSWORD Methods----------------
userSchema.methods.isPasswordCorrect = async function (password) {
    return await bcrypt.compare(password, this.password)
}

//-------------------Generate JWT Access Token Method----------------
userSchema.methods.generateAccessToken = function () {
    const payload = {
        _id: this._id,
        email: this.email,
        username: this.username,
    }
    return jwt.sign(
        payload, 
        process.env.ACCESS_TOKEN_SECRET, 
        {expiresIn: process.env.ACCESS_TOKEN_EXPIRY
    })
}

//-------------------Generate JWT Refresh Token Method----------------
userSchema.methods.generateRefreshToken = function () {
    const payload = {
        _id: this._id,
        // unique id so two tokens issued in the same second are never identical (rotation relies on it)
        jti: crypto.randomUUID(),
        
    }
    return jwt.sign(
        payload, 
        process.env.REFRESH_TOKEN_SECRET, 
        {expiresIn: process.env.REFRESH_TOKEN_EXPIRY
    })
}

//-------------Temporary token for email verification & password reset----------------
userSchema.methods.generateTemporaryToken = function () {
   const unHashedToken = crypto.randomBytes(20).toString("hex");

    const hashedToken = crypto
    .createHash("sha256")
    .update(unHashedToken)
    .digest("hex");

    
    const TokenExpiry = Date.now() + 20 * 60 * 1000; // 20 minutes from now

    return {
        unHashedToken,
        hashedToken,
        TokenExpiry,
    };
}


const userTable = mongoose.model("User", userSchema);
export {userTable}