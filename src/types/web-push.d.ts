// web-push tip tanımı içermez; kullandığımız kadarı burada
declare module "web-push" {
  interface Subscription {
    endpoint: string;
    keys: { p256dh: string; auth: string };
  }
  interface Options {
    vapidDetails: { subject: string; publicKey: string; privateKey: string };
    TTL?: number;
    timeout?: number;
  }
  export function sendNotification(sub: Subscription, payload: string, options: Options): Promise<unknown>;
}
