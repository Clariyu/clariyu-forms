import { Auth, TeamGuard } from '@decorator'
import { UpdateBrandKitInput } from '@graphql'
import { pickObject } from '@heyform-inc/utils'
import { Args, Mutation, Resolver } from '@nestjs/graphql'
import { BrandKitService } from '@service'
import { assertSafeTheme } from '@utils'

@Resolver()
@Auth()
export class UpdateBrandKitResolver {
  constructor(private readonly brandKitService: BrandKitService) {}

  @Mutation(returns => Boolean)
  @TeamGuard()
  async updateBrandKit(@Args('input') input: UpdateBrandKitInput): Promise<boolean> {
    assertSafeTheme(input.theme)

    return this.brandKitService.update(input.teamId, pickObject(input, [], ['teamId']))
  }
}
