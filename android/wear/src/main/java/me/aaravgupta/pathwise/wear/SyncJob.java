package me.aaravgupta.pathwise.wear;

import android.app.job.JobInfo;
import android.app.job.JobParameters;
import android.app.job.JobScheduler;
import android.app.job.JobService;
import android.content.ComponentName;
import android.content.Context;

/** Syncs every few hours in the background. Each sync renews the sign-in, so the watch stays signed in. */
public class SyncJob extends JobService {
  static void schedule(Context c) {
    JobScheduler js = c.getSystemService(JobScheduler.class);
    if (js == null || js.getPendingJob(1) != null) return;
    js.schedule(new JobInfo.Builder(1, new ComponentName(c, SyncJob.class))
      .setPeriodic(4 * 60 * 60 * 1000L)
      .setRequiredNetworkType(JobInfo.NETWORK_TYPE_ANY)
      .setPersisted(true)
      .build());
  }
  @Override public boolean onStartJob(JobParameters p) {
    new Thread(() -> {
      boolean retry = false;
      try { Api.sync(new Store(this)); }
      catch (Api.Failure f) { retry = !f.signedOut(); }
      catch (Exception e) { retry = true; }
      jobFinished(p, retry);
    }).start();
    return true;
  }
  @Override public boolean onStopJob(JobParameters p) { return true; }
}
