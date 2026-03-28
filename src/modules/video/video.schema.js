import mongoose from 'mongoose';

const videoSchema = new mongoose.Schema(
  {
    // Video Information
    title: {
      type: String,
      required: [true, 'Video title is required'],
      trim: true,
      minlength: [3, 'Title must be at least 3 characters'],
      maxlength: [200, 'Title cannot exceed 200 characters'],
    },

    description: {
      type: String,
      maxlength: [1000, 'Description cannot exceed 1000 characters'],
    },

    // Course Reference
    courseId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Course',
      required: [true, 'Course ID is required'],
      index: true,
    },

    sectionId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Section',
      required: [true, 'Section ID is required'],
      index: true,
    },

    // Video Content
    youtubeVideoId: {
      type: String,
      default: null,
      index: true,
      sparse: true,
    },

    provider: {
      type: String,
      enum: ['YOUTUBE', 'VIMEO'],
      default: 'YOUTUBE',
      index: true,
    },

    providerVideoId: {
      type: String,
      required: [true, 'Provider video ID is required'],
      index: true,
    },

    playbackPolicy: {
      type: String,
      enum: ['public', 'tokenized', 'domain_restricted'],
      default: 'tokenized',
    },

    duration: {
      type: Number, // in seconds
      required: [true, 'Duration is required'],
      min: [1, 'Duration must be at least 1 second'],
    },

    // Demo vs Paid Video
    isDemo: {
      type: Boolean,
      default: false,
      index: true,
    },

    // Video Sequence & Order
    sequenceNumber: {
      type: Number,
      required: [true, 'Sequence number is required'],
      min: [1, 'Sequence number must start from 1'],
    },

    // Access Control
    requiresEnrollment: {
      type: Boolean,
      default: true, // If true, only enrolled students can access
    },

    // Video Content Metadata
    transcript: {
      type: String,
      default: null,
    },

    resources: [
      {
        name: String,
        url: String,
        type: {
          type: String,
          enum: ['pdf', 'code', 'document', 'link'],
        },
      },
    ],

    // Engagement Metrics
    totalViews: {
      type: Number,
      default: 0,
    },

    averageWatchTime: {
      type: Number, // in seconds
      default: 0,
    },

    completionRate: {
      type: Number, // percentage of viewers who completed
      default: 0,
      min: 0,
      max: 100,
    },

    // Status
    isActive: {
      type: Boolean,
      default: true,
      index: true,
    },

    isPublished: {
      type: Boolean,
      default: true,
      index: true,
    },

    // Thumbnail & Preview
    thumbnail: {
      type: String,
      default: null,
    },

    previewImage: {
      type: String,
      default: null,
    },

    originalFilename: {
      type: String,
      default: null,
    },
  },
  {
    timestamps: true,
    indexes: [
      { courseId: 1, sequenceNumber: 1 },
      { courseId: 1, isDemo: 1 },
      { courseId: 1, isPublished: 1 },
      { youtubeVideoId: 1 },
      { provider: 1, providerVideoId: 1 },
      { createdAt: -1 },
    ],
  }
);

// Sequence number is global within a course and must be unique.
videoSchema.index(
  { courseId: 1, sequenceNumber: 1 },
  { unique: true }
);

// Section-level sequence lookup index (non-unique) for admin/course rendering queries.
videoSchema.index({ sectionId: 1, sequenceNumber: 1 });

const Video = mongoose.model('Video', videoSchema);

export default Video;
