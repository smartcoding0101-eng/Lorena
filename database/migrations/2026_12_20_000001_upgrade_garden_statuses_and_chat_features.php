<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('garden_statuses', function (Blueprint $table) {
            if (! Schema::hasColumn('garden_statuses', 'author_name')) {
                $table->string('author_name', 80)->nullable()->after('user_id');
            }
            if (! Schema::hasColumn('garden_statuses', 'is_guest')) {
                $table->boolean('is_guest')->default(false)->after('author_name');
            }
        });

        Schema::table('garden_status_comments', function (Blueprint $table) {
            if (! Schema::hasColumn('garden_status_comments', 'reply_to_id')) {
                $table->foreignId('reply_to_id')
                    ->nullable()
                    ->after('user_id')
                    ->constrained('garden_status_comments')
                    ->nullOnDelete();
            }
            if (! Schema::hasColumn('garden_status_comments', 'reactions')) {
                $table->json('reactions')->nullable()->after('body');
            }
            if (! Schema::hasColumn('garden_status_comments', 'edit_token_hash')) {
                $table->string('edit_token_hash', 64)->nullable()->after('is_admin_reply');
            }
            if (! Schema::hasColumn('garden_status_comments', 'edited_at')) {
                $table->timestamp('edited_at')->nullable()->after('edit_token_hash');
            }
        });

        if (! Schema::hasColumn('users', 'last_seen_at')) {
            Schema::table('users', function (Blueprint $table) {
                $table->timestamp('last_seen_at')->nullable();
            });
        }

        if (! Schema::hasTable('garden_settings')) {
            Schema::create('garden_settings', function (Blueprint $table) {
                $table->string('key', 100)->primary();
                $table->text('value')->nullable();
                $table->timestamps();
            });

            DB::table('garden_settings')->insert([
                'key' => 'allow_guest_statuses',
                'value' => '1',
                'created_at' => now(),
                'updated_at' => now(),
            ]);
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('garden_settings');

        if (Schema::hasColumn('users', 'last_seen_at')) {
            Schema::table('users', function (Blueprint $table) {
                $table->dropColumn('last_seen_at');
            });
        }

        Schema::table('garden_status_comments', function (Blueprint $table) {
            if (Schema::hasColumn('garden_status_comments', 'reply_to_id')) {
                $table->dropConstrainedForeignId('reply_to_id');
            }
            foreach (['reactions', 'edit_token_hash', 'edited_at'] as $col) {
                if (Schema::hasColumn('garden_status_comments', $col)) {
                    $table->dropColumn($col);
                }
            }
        });

        Schema::table('garden_statuses', function (Blueprint $table) {
            foreach (['author_name', 'is_guest'] as $col) {
                if (Schema::hasColumn('garden_statuses', $col)) {
                    $table->dropColumn($col);
                }
            }
        });
    }
};
