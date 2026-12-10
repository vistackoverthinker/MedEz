import mongoose, { type Document, type Model, Schema } from "mongoose";
import { USER_ROLES, type UserRole } from "@medez/shared";

export interface IUser {
  email: string;
  passwordHash: string;
  name: string;
  phone?: string;
  role: UserRole;
  clientId: mongoose.Types.ObjectId | null;
  isActive: boolean;
  refreshTokenHash: string | null;
  lastLoginAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

export type UserDocument = IUser & Document;

const userSchema = new Schema<IUser>(
  {
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true
    },
    passwordHash: {
      type: String,
      required: true,
      select: false
    },
    name: {
      type: String,
      required: true,
      trim: true
    },
    phone: {
      type: String,
      trim: true
    },
    role: {
      type: String,
      enum: USER_ROLES,
      required: true
    },
    clientId: {
      type: Schema.Types.ObjectId,
      ref: "Client",
      default: null
    },
    isActive: {
      type: Boolean,
      default: true
    },
    refreshTokenHash: {
      type: String,
      default: null,
      select: false
    },
    lastLoginAt: {
      type: Date,
      default: null
    }
  },
  {
    collection: "users",
    timestamps: true
  }
);

userSchema.index({ role: 1, isActive: 1 });
userSchema.index({ clientId: 1 });

export const UserModel: Model<IUser> =
  mongoose.models.User ?? mongoose.model<IUser>("User", userSchema);
