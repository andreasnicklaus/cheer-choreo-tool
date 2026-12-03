import logger from "@/plugins/winston";
import db from "@/db/db";
import Choreo from "@/db/models/choreo";
import ChoreoParticipation from "@/db/models/choreoParticipation";
import Club from "@/db/models/club";
import Feedback from "@/db/models/feedback";
import Hit from "@/db/models/hit";
import HitMembership from "@/db/models/hitMembership";
import Lineup from "@/db/models/lineup";
import LoginHistory from "@/db/models/loginHistory";
import Member from "@/db/models/member";
import NotificationModel from "@/db/models/notification";
import Position from "@/db/models/position";
import Season from "@/db/models/season";
import SeasonTeam from "@/db/models/seasonTeam";
import Team from "@/db/models/team";
import User from "@/db/models/user";
import UserAccess from "@/db/models/userAccess";
// eslint-disable-next-line @typescript-eslint/no-unused-vars
import Admin from "@/db/models/admin";
import seed from "./seed";
import migrate from "./migrations";

Team.hasMany(SeasonTeam, {
  onDelete: "CASCADE",
});
SeasonTeam.belongsTo(Team);
SeasonTeam.hasMany(Member, {
  onDelete: "CASCADE",
});
Member.belongsTo(SeasonTeam);

Season.hasMany(SeasonTeam, {
  onDelete: "CASCADE",
});
SeasonTeam.belongsTo(Season);

Club.hasMany(Team, {
  onDelete: "CASCADE",
});
Team.belongsTo(Club);

SeasonTeam.hasMany(Choreo, {
  onDelete: "CASCADE",
});
Choreo.belongsTo(SeasonTeam);

Choreo.hasMany(Lineup, {
  onDelete: "CASCADE",
});
Lineup.belongsTo(Choreo);

Choreo.hasMany(Hit, {
  onDelete: "CASCADE",
});
Hit.belongsTo(Choreo);

Choreo.belongsToMany(Member, {
  through: ChoreoParticipation,
  as: "Participants",
});
Member.belongsToMany(Choreo, {
  through: ChoreoParticipation,
});
ChoreoParticipation.belongsTo(Choreo);
ChoreoParticipation.belongsTo(Member);

Hit.belongsToMany(Member, { through: HitMembership });
Member.belongsToMany(Hit, { through: HitMembership });

Lineup.hasMany(Position, {
  onDelete: "CASCADE",
});
Position.belongsTo(Lineup);

Member.hasMany(Position, {
  onDelete: "CASCADE",
});
Position.belongsTo(Member);

User.hasMany(Club, {
  onDelete: "CASCADE",
});
Club.belongsTo(User);

User.hasMany(Team, {
  onDelete: "CASCADE",
});
Team.belongsTo(User);

User.hasMany(SeasonTeam, {
  onDelete: "CASCADE",
});
SeasonTeam.belongsTo(User);

User.hasMany(Member, {
  onDelete: "CASCADE",
});
Member.belongsTo(User);

User.hasMany(Choreo, {
  onDelete: "CASCADE",
});
Choreo.belongsTo(User);

User.hasMany(Lineup, {
  onDelete: "CASCADE",
});
Lineup.belongsTo(User);

User.hasMany(Position, {
  onDelete: "CASCADE",
});
Position.belongsTo(User);

User.hasMany(Hit, {
  onDelete: "CASCADE",
});
Hit.belongsTo(User);

User.hasMany(Season, {
  onDelete: "CASCADE",
});
Season.belongsTo(User);

Feedback.belongsTo(User);
User.hasMany(Feedback);

NotificationModel.belongsTo(User);
User.hasMany(NotificationModel);

User.hasMany(LoginHistory, {
  onDelete: "CASCADE",
});
LoginHistory.belongsTo(User);

User.hasMany(UserAccess, {
  as: "childAccess",
  foreignKey: "childUserId",
  onDelete: "CASCADE",
});
UserAccess.belongsTo(User, {
  as: "child",
  foreignKey: "childUserId",
});

User.hasMany(UserAccess, {
  as: "ownerAccess",
  foreignKey: "ownerUserId",
  onDelete: "CASCADE",
});
UserAccess.belongsTo(User, {
  as: "owner",
  foreignKey: "ownerUserId",
});

Club.belongsTo(User, { as: "creator", foreignKey: "creatorId" });
Club.belongsTo(User, { as: "updater", foreignKey: "updaterId" });

Team.belongsTo(User, { as: "creator", foreignKey: "creatorId" });
Team.belongsTo(User, { as: "updater", foreignKey: "updaterId" });

SeasonTeam.belongsTo(User, { as: "creator", foreignKey: "creatorId" });
SeasonTeam.belongsTo(User, { as: "updater", foreignKey: "updaterId" });

Member.belongsTo(User, { as: "creator", foreignKey: "creatorId" });
Member.belongsTo(User, { as: "updater", foreignKey: "updaterId" });

Choreo.belongsTo(User, { as: "creator", foreignKey: "creatorId" });
Choreo.belongsTo(User, { as: "updater", foreignKey: "updaterId" });

Lineup.belongsTo(User, { as: "creator", foreignKey: "creatorId" });
Lineup.belongsTo(User, { as: "updater", foreignKey: "updaterId" });

Position.belongsTo(User, { as: "creator", foreignKey: "creatorId" });
Position.belongsTo(User, { as: "updater", foreignKey: "updaterId" });

Hit.belongsTo(User, { as: "creator", foreignKey: "creatorId" });
Hit.belongsTo(User, { as: "updater", foreignKey: "updaterId" });

Season.belongsTo(User, { as: "creator", foreignKey: "creatorId" });
Season.belongsTo(User, { as: "updater", foreignKey: "updaterId" });

Feedback.belongsTo(User, { as: "creator", foreignKey: "creatorId" });
Feedback.belongsTo(User, { as: "updater", foreignKey: "updaterId" });

NotificationModel.belongsTo(User, { as: "creator", foreignKey: "creatorId" });
NotificationModel.belongsTo(User, { as: "updater", foreignKey: "updaterId" });

const DB_SYNC_LOCK_KEY1 = 48151623;
const DB_SYNC_LOCK_KEY2 = 2342;

type DatabaseConnection = {
  query: (text: string, values?: unknown[]) => Promise<unknown>;
};

async function withDbSyncLock(callback: () => Promise<void>): Promise<void> {
  if (db.getDialect() !== "postgres") {
    return callback();
  }
  const connection = (await db.connectionManager.getConnection({
    type: "write",
  })) as DatabaseConnection;
  try {
    await connection.query("SELECT pg_advisory_lock($1, $2);", [
      DB_SYNC_LOCK_KEY1,
      DB_SYNC_LOCK_KEY2,
    ]);
  } catch (err) {
    db.connectionManager.releaseConnection(connection);
    throw err;
  }
  try {
    await callback();
  } finally {
    try {
      await connection.query("SELECT pg_advisory_unlock($1, $2);", [
        DB_SYNC_LOCK_KEY1,
        DB_SYNC_LOCK_KEY2,
      ]);
    } finally {
      db.connectionManager.releaseConnection(connection);
    }
  }
}

const syncPromise = withDbSyncLock(async () => {
  await db.sync({ alter: true });
  if (process.env.NODE_ENV !== "test") {
    await seed();
  }
  await migrate();
})
  .then(() => logger.info("Database sync complete"))
  .catch((e) => {
    const detail =
      e instanceof Error && e.stack ? e.stack : e.message || String(e);
    logger.warn(`Database sync/seeding/migration deferred: ${detail}`);
  });

export { syncPromise };
export default db;
