import mongoose from "mongoose";

const connectDB = async () => {
  try {
    const mongoUri = process.env.MONGO_URI;
    if (!mongoUri) {
      throw new Error(
        "MONGO_URI is not set. Add it to MediConnect-Backend/.env.",
      );
    }

    const connection = await mongoose.connect(mongoUri, {
      family: 4,
    });

    console.log("================================");
    console.log("MongoDB Connected Successfully");
    console.log(`Database Host: ${connection.connection.host}`);
    console.log(`Database Name: ${connection.connection.name}`);
    console.log("================================");
  } catch (error) {
    console.error("MongoDB Connection Failed:", error.message);
    process.exit(1);
  }
};

export default connectDB;
