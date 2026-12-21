// import { defaultChoreos } from "./choreo";
import { defaultTeam } from "./defaultTeam";
import { defaultUserId } from "./defaultUserId";
import { defaultMembers } from "./member";
import { defaultSeasons } from "./season";
import { defaultUser } from "./user";

const defaultChoreos = [
  {
    id: "8047e84e-cebb-435a-8772-5709b9ab82f3",
    name: "Default Choreo",
    counts: 60,
    createdAt: "2025-06-09T10:37:01.158Z",
    updatedAt: "2025-06-09T10:37:01.158Z",
    deletedAt: null,
    UserId: defaultUserId,
    ClubId: "20f5bc46-de1b-4316-beaa-df927bbe57fc",
    Team: defaultTeam,
    Hits: [],
    Lineups: [],
    Participants: defaultMembers,
    SeasonTeam: {
      id: "047efd99-663d-4de8-8b51-68ec9f424b72",
      SeasonID: defaultSeasons[1].id,
      Season: defaultSeasons[1],
      Choreos: [],
      createdAt: "2025-06-09T10:37:01.158Z",
      updatedAt: "2025-06-09T10:37:01.158Z",
      deletedAt: null,
      UserId: defaultUserId,
      Members: [],
      Team: defaultTeam,
    },
    creator: defaultUser,
    creatorId: defaultUserId,
    updater: defaultUser,
    updaterId: defaultUserId,
    User: defaultUser,
  },
];

export const defaultSeasonTeams = [
  {
    id: "b0c75d64-4cf8-4a12-a76f-65549a0ab5e7",
    SeasonID: defaultSeasons[0].id,
    Season: defaultSeasons[0],
    Choreos: defaultChoreos,
    createdAt: "2025-06-09T10:37:01.158Z",
    updatedAt: "2025-06-09T10:37:01.158Z",
    deletedAt: null,
    UserId: defaultUserId,
    Members: defaultMembers,
    Team: defaultTeam,
  },
  {
    id: "047efd99-663d-4de8-8b51-68ec9f424b72",
    SeasonID: defaultSeasons[1].id,
    Season: defaultSeasons[1],
    Choreos: [],
    createdAt: "2025-06-09T10:37:01.158Z",
    updatedAt: "2025-06-09T10:37:01.158Z",
    deletedAt: null,
    UserId: defaultUserId,
    Members: defaultMembers,
    Team: defaultTeam,
  },
];
