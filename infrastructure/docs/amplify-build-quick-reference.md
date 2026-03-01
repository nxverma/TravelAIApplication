# Amplify Build Settings - Quick Reference

## Build Spec Overview

```yaml
version: 1
frontend:
  phases:
    preBuild:
      - cd frontend
      - npm ci
      - npm run lint (production only)
    build:
      - npm run build
      - du -sh dist
    postBuild:
      - test -f dist/index.html
  artifacts:
    baseDirectory: frontend/dist
  cache:
    - node_modules
    - npm cache
    - vite cache
```

## Environment Variables

### App-Level (All Branches)

| Variable | Value | Purpose |
|----------|-------|---------|
| `AMPLIFY_MONOREPO_APP_ROOT` | `frontend` | Monorepo root |
| `NODE_ENV` | `production`/`development` | Build mode |
| `AMPLIFY_DIFF_DEPLOY` | `true` | Deploy only changes |
| `NODE_OPTIONS` | `--max-old-space-size=4096` | Memory limit |
| `AMPLIFY_CACHE_NODE_MODULES` | `true` | Enable caching |

### Branch-Level (Per Environment)

| Variable | Dev | Staging | Production |
|----------|-----|---------|------------|
| `VITE_ENVIRONMENT` | `dev` | `staging` | `production` |
| `VITE_API_URL` | `https://api-dev...` | `https://api-staging...` | `https://api...` |
| `VITE_AWS_REGION` | `us-east-1` | `us-east-1` | `us-east-1` |

## Build Times

| Environment | First Build | Cached Build |
|-------------|-------------|--------------|
| Development | 5-6 min | 3-4 min |
| Staging | 6-7 min | 4-5 min |
| Production | 6-7 min | 4-5 min |

## Common Commands

### Deploy Configuration
```bash
cd infrastructure
npm run build
cdk deploy TravelAIStack-dev --context stage=dev
```

### Trigger Build
```bash
aws amplify start-job \
  --app-id $AMPLIFY_APP_ID \
  --branch-name develop \
  --job-type RELEASE
```

### Check Build Status
```bash
aws amplify list-jobs \
  --app-id $AMPLIFY_APP_ID \
  --branch-name develop \
  --max-results 5
```

### Clear Cache
```bash
# Via Console: Amplify > App > Branch > Clear cache
# Or trigger new build with cache cleared
```

## Troubleshooting

### Build Fails: npm ci
- Check package-lock.json is committed
- Verify Node.js version matches
- Run `npm ci` locally to test

### Build Fails: npm run build
- Run `npm run build` locally
- Fix TypeScript errors
- Check environment variables

### App Doesn't Load
- Verify `dist/index.html` exists
- Check `VITE_API_URL` is correct
- Check browser console for errors

### Slow Builds
- Verify cache is working
- Check bundle size
- Audit dependencies

## Performance Tips

1. **Enable Caching**: Already configured
2. **Code Splitting**: Already in vite.config.ts
3. **Optimize Dependencies**: Remove unused packages
4. **Compress Assets**: Use vite-plugin-compression
5. **Monitor Bundle Size**: Run `npm run build` locally

## Documentation

- **Full Guide**: `amplify-build-configuration.md`
- **Task Summary**: `TASK-19.3-BUILD-SETTINGS.md`
- **Deployment Guide**: `amplify-deployment-guide.md`
- **Troubleshooting**: `amplify-github-troubleshooting.md`

## Next Steps

1. Deploy updated configuration
2. Verify build settings in Console
3. Trigger test build
4. Monitor build performance
5. Set up custom domain (Task 19.4)
